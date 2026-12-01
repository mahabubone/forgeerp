import 'dotenv/config';
import { Client } from 'pg';

const testUrl = process.env.TEST_DATABASE_URL ?? 'postgres://forgerp:forgerp@localhost:5432/forgerp_test';
const adminUrl = process.env.TEST_ADMIN_DATABASE_URL ?? 'postgres://forgerp:forgerp@localhost:5432/postgres';

async function main() {
  const databaseName = new URL(testUrl).pathname.slice(1);
  if (!databaseName) throw new Error('TEST_DATABASE_URL must include a database name');

  const admin = new Client({ connectionString: adminUrl });
  await admin.connect();
  try {
    const existing = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      databaseName,
    ]);
    if (existing.rowCount === 0) {
      await admin.query(`CREATE DATABASE "${databaseName}"`);
      console.log(`Created test database ${databaseName}`);
    }
  } finally {
    await admin.end();
  }

  process.env.DATABASE_URL = testUrl;
  const { migrate } = await import('drizzle-orm/node-postgres/migrator');
  const { db, pool } = await import('../src/db/client');
  try {
    await migrate(db, { migrationsFolder: 'drizzle' });
    console.log(`Test database ${databaseName} is ready`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error('Test database preparation failed:', error);
  process.exitCode = 1;
});
