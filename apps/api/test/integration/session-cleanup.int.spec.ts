import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { sessions, users } from '../../src/db/schema';
import { hashToken } from '../../src/common/crypto';
import { SessionCleanupService } from '../../src/jobs/session-cleanup.service';
import { resetDatabase } from '../helpers';

const cleanup = new SessionCleanupService(db);
const now = new Date('2026-12-02T12:00:00.000Z');

async function seedSession(expiresAt: Date, revokedAt: Date | null) {
  const [user] = await db
    .insert(users)
    .values({ email: `job-${Math.random().toString(36).slice(2)}@test.local`, passwordHash: 'test', fullName: 'Job' })
    .returning();
  const [session] = await db
    .insert(sessions)
    .values({ userId: user.id, tokenHash: hashToken(`token-${Math.random()}`), expiresAt, revokedAt })
    .returning();
  return session;
}

describe('session cleanup (integration)', () => {
  beforeEach(resetDatabase);

  it('purges expired and long-revoked sessions but keeps active ones', async () => {
    const expired = await seedSession(new Date('2026-12-01T12:00:00Z'), null);
    const oldRevoked = await seedSession(new Date('2026-12-20T12:00:00Z'), new Date('2026-11-20T12:00:00Z'));
    const active = await seedSession(new Date('2026-12-20T12:00:00Z'), null);
    const recentRevoked = await seedSession(new Date('2026-12-20T12:00:00Z'), new Date('2026-11-30T12:00:00Z'));

    const count = await cleanup.purge(now, 7);
    expect(count).toBe(2);

    for (const id of [expired.id, oldRevoked.id]) {
      expect(await db.select().from(sessions).where(eq(sessions.id, id))).toHaveLength(0);
    }
    for (const id of [active.id, recentRevoked.id]) {
      expect(await db.select().from(sessions).where(eq(sessions.id, id))).toHaveLength(1);
    }
  });

  it('is idempotent', async () => {
    await seedSession(new Date('2026-12-01T12:00:00Z'), null);
    expect(await cleanup.purge(now, 7)).toBe(1);
    expect(await cleanup.purge(now, 7)).toBe(0);
  });

  it('honors a different retention window', async () => {
    await seedSession(new Date('2026-12-20T12:00:00Z'), new Date('2026-11-28T12:00:00Z'));
    expect(await cleanup.purge(now, 2)).toBe(1);
    expect(await cleanup.purge(now, 10)).toBe(0);
  });
});