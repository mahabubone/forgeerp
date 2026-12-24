import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

const connectionString =
  process.env.DATABASE_URL ?? 'postgres://forgerp:forgerp@localhost:5432/forgerp';

const requestedPoolMax = Number(process.env.DATABASE_POOL_MAX ?? 10);
const max = Number.isInteger(requestedPoolMax) && requestedPoolMax > 0 ? requestedPoolMax : 10;

export const pool = new Pool({
  connectionString,
  max,
  idleTimeoutMillis: 30_000,
});

export const db = drizzle(pool, { schema });

export type Database = typeof db;
export { schema };
