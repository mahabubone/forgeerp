import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { sessions, users } from '../../src/db/schema';
import { hashPassword, generateSessionToken, hashToken } from '../../src/common/crypto';
import { AuditService } from '../../src/modules/access/audit.service';
import { MfaService } from '../../src/modules/auth/mfa.service';
import { AuthService } from '../../src/modules/auth/auth.service';
import { resetDatabase } from '../helpers';

const audit = new AuditService(db);
const auth = new AuthService(
  db,
  audit,
  { isThrottled: async () => false, recordFailure: async () => {}, clear: async () => {} } as never,
  new MfaService(db, audit),
);

function fakeResponse() {
  return { cookie: () => {}, clearCookie: () => {} } as never;
}

async function seed() {
  const [user] = await db.insert(users).values({
    email: `lock-${Math.random().toString(36).slice(2)}@test.local`,
    passwordHash: await hashPassword('Password!123'),
    fullName: 'Lock',
  }).returning();
  return user;
}

describe('login hardening (integration)', () => {
  beforeEach(resetDatabase);

  it('locks the account after repeated failures and unlocks it', async () => {
    const user = await seed();
    for (let i = 0; i < 5; i += 1) {
      await expect(auth.login({ email: user.email, password: 'wrong' }, fakeResponse())).rejects.toThrow('Invalid credentials');
    }
    const [locked] = await db.select().from(users).where(eq(users.id, user.id));
    expect(locked.lockedUntil).not.toBeNull();
    await expect(auth.login({ email: user.email, password: 'Password!123' }, fakeResponse())).rejects.toThrow('Invalid credentials');

    await auth.unlock(user.id, user.id);
    await expect(auth.login({ email: user.email, password: 'Password!123' }, fakeResponse())).resolves.toEqual({ ok: true });
  });

  it('lists and revokes sessions', async () => {
    const user = await seed();
    await db.insert(sessions).values([
      { userId: user.id, tokenHash: hashToken(generateSessionToken()), expiresAt: new Date(Date.now() + 60000) },
      { userId: user.id, tokenHash: hashToken(generateSessionToken()), expiresAt: new Date(Date.now() + 60000) },
    ]);
    const list = await auth.listSessions(user.id, '');
    expect(list).toHaveLength(2);
    await auth.revokeSession(user.id, list[0].id);
    const [revoked] = await db.select().from(sessions).where(eq(sessions.id, list[0].id));
    expect(revoked.revokedAt).not.toBeNull();
    await auth.revokeAllSessions(user.id, '00000000-0000-4000-8000-000000000000');
    const rows = await db.select().from(sessions).where(eq(sessions.userId, user.id));
    expect(rows.every((row) => row.revokedAt !== null)).toBe(true);
  });
});