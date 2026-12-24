import 'dotenv/config';
import { pool } from '../db/client';
import { startWorker, type WorkerRuntime } from './runner';

let runtime: WorkerRuntime | null = null;

async function shutdown(signal: string) {
  console.log(`[worker] ${signal} received, shutting down`);
  await runtime?.close();
  await pool.end();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

async function main() {
  runtime = await startWorker();
}

main().catch((error) => {
  console.error('[worker] failed to start:', error instanceof Error ? error.message : error);
  process.exit(1);
});
