import { describe, expect, it } from 'vitest';
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';

const url = process.env.REDIS_URL ?? 'redis://localhost:6379';

describe('BullMQ queue (integration)', () => {
  it('enqueues and processes a job through a worker', async () => {
    const connection = new Redis(url, { maxRetriesPerRequest: null });
    const queueName = `test-${Math.random().toString(36).slice(2)}`;
    const queue = new Queue(queueName, { connection });

    let processed: unknown;
    const worker = new Worker(
      queueName,
      async (job) => ({ seen: job.data.value }),
      { connection },
    );
    worker.on('completed', (job, result) => {
      processed = result;
      void job;
    });

    try {
      const job = await queue.add('ping', { value: 42 });
      expect(job.id).toBeTruthy();

      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('job did not complete')), 5000);
        worker.on('completed', () => {
          clearTimeout(timeout);
          resolve();
        });
      });

      expect(processed).toEqual({ seen: 42 });
    } finally {
      await worker.close();
      await queue.close();
      await connection.quit();
    }
  });
});