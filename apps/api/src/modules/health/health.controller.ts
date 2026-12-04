import { Controller, Get, Inject } from '@nestjs/common';
import { Redis } from 'ioredis';
import { ApiTags } from '@nestjs/swagger';
import { sql } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import { accounts } from '../../db/schema';
import type { Database } from '../../db/client';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  @Get('live')
  live() {
    return { status: 'ok', uptimeSeconds: Math.floor(process.uptime()) };
  }

  @Get('ready')
  async ready() {
    const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    });
    let queue: 'ok' | 'error' = 'ok';
    try {
      await redis.connect();
      await redis.ping();
    } catch {
      queue = 'error';
    } finally {
      redis.disconnect();
    }
    let database: 'ok' | 'error' = 'ok';
    try {
      await this.db.select({ id: accounts.id }).from(accounts).limit(1);
    } catch {
      database = 'error';
    }
    return {
      status: database === 'ok' && queue === 'ok' ? 'ready' : 'degraded',
      database,
      queue,
    };
  }

  @Get()
  async check() {
    let database: 'ok' | 'error' = 'ok';
    try {
      await this.db.execute(sql`SELECT 1`);
    } catch {
      database = 'error';
    }
    return {
      status: database === 'ok' ? 'ok' : 'degraded',
      database,
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}