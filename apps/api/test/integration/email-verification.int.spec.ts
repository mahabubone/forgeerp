import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { emailVerificationTokens, sessions, users } from '../../src/db/schema';
import { generateSessionToken, hashToken } from '../../src/common/crypto';
import { AuditService } from '../../src/modules/access/audit.service';
import { EmailVerificationService } from '../../src/modules/auth/email-verification.service';
import { resetDatabase } from '../helpers';

const sent: Array<{ to: string; template: string; values: Record<string, string> }> = [];
const email = { send: async (_org: string, message: typeof sent[number]) => {
  sent.push(message);
  return { id: 'delivery' };
} } as never;
const service = new EmailVerificationService(db, new AuditService(db), email);

async function seed() {
  const [user] = await db.insert(users).values({
    email: `verify-${Math.random().toString(36).slice(2)}@test.local`,
    passwordHash: 'test',
    fullName: 'Verify',
    emailVerifiedAt: null,
  }).returning();
  return user;
}

describe('email verification (integration)', () => {
  beforeEach(() => {
    sent.length = 0;
    return resetDatabase();
  });

  it('issues and consumes a single-use verification token', async () => {
    const user = await seed();
    await service.issue(user.id, 'new.address@test.local');
    const [record] = await db.select().from(emailVerificationTokens);
    expect(record.email).toBe('new.address@test.local');
    const token = 'raw-token-value';
    await db.update(emailVerificationTokens).set({ tokenHash: hashToken(token) }).where(eq(emailVerificationTokens.id, record.id));

    await service.verify(token);
    const [updated] = await db.select().from(users).where(eq(users.id, user.id));
    expect(updated.email).toBe('new.address@test.local');
    expect(updated.emailVerifiedAt).not.toBeNull();
    await expect(service.verify(token)).rejects.toThrow('invalid or expired');
  });

  it('delivers the verification token by email', async () => {
    const user = await seed();
    await service.issue(user.id, 'delivered@test.local', 'org-1');
    expect(sent).toHaveLength(1);
    expect(sent[0].template).toBe('email_verification');
    expect(sent[0].values.token).toMatch(/^[A-Za-z0-9_-]{16,}$/);
    expect(sent[0].values.link).toContain('/verify-email?token=');
  });

  it('revokes sessions when a verified email change occurs', async () => {
    const user = await seed();
    await db.insert(sessions).values({
      userId: user.id,
      tokenHash: hashToken(generateSessionToken()),
      expiresAt: new Date(Date.now() + 60000),
    });
    const token = 'change-token';
    await db.insert(emailVerificationTokens).values({
      userId: user.id,
      email: 'changed@test.local',
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 60000),
    });
    await service.verify(token);
    const [session] = await db.select().from(sessions);
    expect(session.revokedAt).not.toBeNull();
  });

  it('reports verification status', async () => {
    const user = await seed();
    expect(await service.isVerified(user.id)).toBe(false);
    await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, user.id));
    expect(await service.isVerified(user.id)).toBe(true);
  });
});