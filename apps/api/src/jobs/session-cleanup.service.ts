import { Inject, Injectable } from '@nestjs/common';
import { lt, or, and, isNotNull } from 'drizzle-orm';
import { DRIZZLE } from '../db/database.module';
import type { Database } from '../db/client';
import { sessions } from '../db/schema';
import { staleSessionCutoff } from './session-cleanup-math';

export const SESSION_RETENTION_DAYS = 7;

@Injectable()
export class SessionCleanupService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async purge(now: Date = new Date(), retentionDays = SESSION_RETENTION_DAYS): Promise<number> {
    const cutoff = staleSessionCutoff(now, retentionDays);
    const deleted = await this.db
      .delete(sessions)
      .where(
        or(
          lt(sessions.expiresAt, now),
          and(
            lt(sessions.revokedAt, cutoff),
            isNotNull(sessions.revokedAt),
          ),
        ),
      )
      .returning({ id: sessions.id });
    return deleted.length;
  }
}