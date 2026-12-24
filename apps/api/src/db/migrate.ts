import 'dotenv/config';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './client';

function resolveMigrationsFolder(): string {
  const candidates = [
    process.env.MIGRATIONS_FOLDER,
    resolve(process.cwd(), 'drizzle'),
    resolve(process.cwd(), 'apps/api/drizzle'),
    resolve(__dirname, '../../drizzle'),
  ].filter((candidate): candidate is string => Boolean(candidate));
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0];
}

async function main() {
  await migrate(db, { migrationsFolder: resolveMigrationsFolder() });
  console.log('Migrations applied.');
}

main()
  .catch((error) => {
    console.error('Migration failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
