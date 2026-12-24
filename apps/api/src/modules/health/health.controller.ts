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

  private buildInfo() {
    const commit = process.env.GIT_SHA ?? process.env.RENDER_GIT_COMMIT ?? '';
    return {
      version: process.env.APP_VERSION ?? '0.1.0',
      commit: commit.slice(0, 12) || null,
      demoMode: process.env.DEMO_MODE === 'true',
    };
  }

  @Get('live')
  live() {
    return { status: 'ok', uptimeSeconds: Math.floor(process.uptime()), ...this.buildInfo() };
  }

  @Get('ready')
  async ready() {
    const workerEnabled = process.env.WORKER_ENABLED !== 'false';
    let queue: 'ok' | 'error' | 'disabled' = 'disabled';
    if (workerEnabled) {
      const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        retryStrategy: () => null,
      });
      queue = 'ok';
      try {
        await redis.connect();
        await redis.ping();
      } catch {
        queue = 'error';
      } finally {
        redis.disconnect();
      }
    }
    let database: 'ok' | 'error' = 'ok';
    try {
      await this.db.select({ id: accounts.id }).from(accounts).limit(1);
    } catch {
      database = 'error';
    }
    return {
      status: database === 'ok' && (queue === 'ok' || queue === 'disabled') ? 'ready' : 'degraded',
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
      ...this.buildInfo(),
    };
  }
}