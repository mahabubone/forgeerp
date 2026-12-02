import 'reflect-metadata';
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { db, pool } from '../db/client';
import { SessionCleanupService } from '../jobs/session-cleanup.service';

const QUEUE_NAME = 'forgerp';
const SCHEDULER_ID = 'session-cleanup-schedule';
const RETENTION_DAYS = 7;

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
const queue = new Queue(QUEUE_NAME, { connection });
const cleanup = new SessionCleanupService(db);

const worker = new Worker(
  QUEUE_NAME,
  async (job) => {
    if (job.name !== 'session-cleanup') return { skipped: true };
    const purged = await cleanup.purge(new Date(), RETENTION_DAYS);
    return { purged };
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
  console.log(`[worker] connected to ${redisUrl}; scheduled ${SCHEDULER_ID}`);
}

void main();
