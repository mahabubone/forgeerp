import 'reflect-metadata';
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { db, pool } from '../db/client';
import { SessionCleanupService } from '../jobs/session-cleanup.service';
import { ReportScheduleService } from '../modules/reporting/report-schedule.service';
import { EmailService } from '../modules/email/email.service';
import { BackupService } from '../jobs/backup.service';

const QUEUE_NAME = 'forgerp';
const SCHEDULER_ID = 'session-cleanup-schedule';
const RETENTION_DAYS = 7;
const BACKUP_SCHEDULE = process.env.BACKUP_SCHEDULE ?? '0 2 * * *';
const BACKUP_VERIFY_SCHEDULE = process.env.BACKUP_VERIFY_SCHEDULE ?? '0 3 * * 0';

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
const queue = new Queue(QUEUE_NAME, { connection });
const cleanup = new SessionCleanupService(db);
const email = new EmailService(db);
const reportSchedules = new ReportScheduleService(db, email);
const backups = new BackupService();

const worker = new Worker(
  QUEUE_NAME,
  async (job) => {
    if (job.name === 'report-schedule-run') {
      const processed = await reportSchedules.runDue();
      return { processed };
    }
    if (job.name === 'backup-run') {
      return backups.run();
    }
    if (job.name === 'backup-verify-run') {
      const result = backups.verify();
      if (!result.ok) throw new Error(`Backup restore drill failed: ${result.error}`);
      return result;
    }
    if (job.name === 'session-cleanup') {
      const purged = await cleanup.purge(new Date(), RETENTION_DAYS);
      return { purged };
    }
    return { skipped: true };
  },
  { connection },
);

worker.on('completed', (job, result) => {
  console.log(`[worker] ${job.name} completed`, result);
});
worker.on('failed', (job, error) => {
  console.error(`[worker] ${job?.name} failed`, error);
});

async function shutdown(signal: string) {
  console.log(`[worker] ${signal} received, shutting down`);
  await worker.close();
  await queue.close();
  await connection.quit();
  await pool.end();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

async function main() {
  await queue.upsertJobScheduler(
    SCHEDULER_ID,
    { pattern: '0 * * * *' },
    { name: 'session-cleanup', data: {} },
  );
  await queue.upsertJobScheduler(
    'report-schedule-schedule',
    { pattern: '0 6 * * *' },
    { name: 'report-schedule-run', data: {} },
  );
  await queue.upsertJobScheduler(
    'backup-schedule',
    { pattern: BACKUP_SCHEDULE },
    { name: 'backup-run', data: {} },
  );
  await queue.upsertJobScheduler(
    'backup-verify-schedule',
    { pattern: BACKUP_VERIFY_SCHEDULE },
    { name: 'backup-verify-run', data: {} },
  );
  console.log(
    `[worker] connected to ${redisUrl}; scheduled cleanup, reports, backups (${BACKUP_SCHEDULE}) and restore drills (${BACKUP_VERIFY_SCHEDULE})`,
  );
}

void main();
