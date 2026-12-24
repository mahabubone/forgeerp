import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { db } from '../db/client';
import { SessionCleanupService } from '../jobs/session-cleanup.service';
import { ReportScheduleService } from '../modules/reporting/report-schedule.service';
import { EmailService } from '../modules/email/email.service';
import { BackupService } from '../jobs/backup.service';
import { DemoProvisioningService } from '../modules/demo/demo.service';

const QUEUE_NAME = 'forgerp';
const RETENTION_DAYS = 7;

export interface WorkerRuntime {
  close: () => Promise<void>;
}

export async function startWorker(options: { schedule?: boolean } = {}): Promise<WorkerRuntime> {
  const backupEnabled = process.env.BACKUP_ENABLED !== 'false';
  const backupSchedule = process.env.BACKUP_SCHEDULE ?? '0 2 * * *';
  const backupVerifySchedule = process.env.BACKUP_VERIFY_SCHEDULE ?? '0 3 * * 0';
  const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
  const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
  const queue = new Queue(QUEUE_NAME, { connection });
  const cleanup = new SessionCleanupService(db);
  const email = new EmailService(db);
  const reportSchedules = new ReportScheduleService(db, email);
  const backups = new BackupService();
  const demoProvisioning = new DemoProvisioningService(db);

  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      if (job.name === 'report-schedule-run') {
        const processed = await reportSchedules.runDue();
        return { processed };
      }
      if (job.name === 'backup-run') {
        if (!backupEnabled) return { skipped: true };
        return backups.run();
      }
      if (job.name === 'backup-verify-run') {
        if (!backupEnabled) return { skipped: true };
        const result = backups.verify();
        if (!result.ok) throw new Error(`Backup restore drill failed: ${result.error}`);
        return result;
      }
      if (job.name === 'session-cleanup') {
        const purged = await cleanup.purge(new Date(), RETENTION_DAYS);
        return { purged };
      }
      if (job.name === 'demo-cleanup') {
        return demoProvisioning.cleanupExpired(new Date());
      }
      return { skipped: true };
    },
    { connection },
  );

  connection.on('error', (error) => {
    console.error('[worker] redis error', error instanceof Error ? error.message : 'unknown error');
  });
  queue.on('error', (error) => {
    console.error('[worker] queue error', error instanceof Error ? error.message : 'unknown error');
  });
  worker.on('error', (error) => {
    console.error('[worker] worker error', error instanceof Error ? error.message : 'unknown error');
  });
  worker.on('completed', (job, result) => {
    console.log(`[worker] ${job.name} completed`, JSON.stringify(result ?? {}));
  });
  worker.on('failed', (job, error) => {
    console.error(`[worker] ${job?.name} failed`, error instanceof Error ? error.message : 'unknown error');
  });

  if (options.schedule !== false) {
    await queue.upsertJobScheduler(
      'session-cleanup-schedule',
      { pattern: '0 * * * *' },
      { name: 'session-cleanup', data: {} },
    );
    await queue.upsertJobScheduler(
      'report-schedule-schedule',
      { pattern: '0 6 * * *' },
      { name: 'report-schedule-run', data: {} },
    );
    await queue.upsertJobScheduler(
      'demo-cleanup-schedule',
      { pattern: '0 * * * *' },
      { name: 'demo-cleanup', data: {} },
    );
    if (backupEnabled) {
      await queue.upsertJobScheduler(
        'backup-schedule',
        { pattern: backupSchedule },
        { name: 'backup-run', data: {} },
      );
      await queue.upsertJobScheduler(
        'backup-verify-schedule',
        { pattern: backupVerifySchedule },
        { name: 'backup-verify-run', data: {} },
      );
    }
  }
  console.log(
    `[worker] connected; scheduled cleanup, reports${backupEnabled ? ', backups and restore drills' : ' (backups disabled)'}`,
  );
  return {
    close: async () => {
      await worker.close();
      await queue.close();
      await connection.quit();
    },
  };
}
