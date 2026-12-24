import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { passwordResetTokens, sessions, users } from '../../src/db/schema';
import { hashPassword, generateSessionToken, hashToken } from '../../src/common/crypto';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { PasswordService } from '../../src/modules/auth/password.service';
import { EmailService } from '../../src/modules/email/email.service';
import { actorFor, resetDatabase } from '../helpers';

const emailService = { send: async () => ({ id: 'delivery' }) } as unknown as EmailService;
const service = new PasswordService(db, new AuditService(db), emailService, { isVerified: async () => true } as never);
const orgService = new OrganizationsService(db, new AuditService(db));

async function seed() {
  const [user] = await db.insert(users).values({
    email: `pw-${Math.random().toString(36).slice(2)}@test.local`,
    passwordHash: await hashPassword('OldPassword!123'),
    fullName: 'Password User',
  }).returning();
  const org = await orgService.create(
    { name: 'PW Org', businessIdentifier: `PW-${Math.random().toString(36).slice(2)}`, baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  return { user, org };
}

describe('password lifecycle (integration)', () => {
  beforeEach(resetDatabase);

  it('changes the password and records the change', async () => {
    const { user } = await seed();
    await expect(service.change(user.id, 'OldPassword!123', 'new')).rejects.toThrow('Password does not meet the policy');
    await service.change(user.id, 'OldPassword!123', 'NewPassword!456');
    const [updated] = await db.select().from(users).where(eq(users.id, user.id));
    expect(updated.mustChangePassword).toBe(false);
    expect(updated.passwordChangedAt).not.toBeNull();
  });

  it('issues and consumes a single-use reset token, revoking sessions', async () => {
    const { user } = await seed();
    const token = generateSessionToken();
    await db.insert(passwordResetTokens).values({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + 60000),
    });
    await db.insert(sessions).values({
      userId: user.id,
      tokenHash: hashToken(generateSessionToken()),
      expiresAt: new Date(Date.now() + 60000),
    });
    await service.reset(token, 'ResetPassword!789');
    const [used] = await db.select().from(passwordResetTokens);
    expect(used.usedAt).not.toBeNull();
    const [session] = await db.select().from(sessions);
    expect(session.revokedAt).not.toBeNull();
    await expect(service.reset(token, 'ResetPassword!789')).rejects.toThrow('invalid or expired');
  });

  it('forgot returns success for unknown emails without creating a token', async () => {
    await expect(service.forgot('unknown@test.local')).resolves.toEqual({ ok: true });
    expect(await db.select().from(passwordResetTokens)).toHaveLength(0);
  });

  it('admin reset sets forced-change and revokes sessions', async () => {
    const { user, org } = await seed();
    await db.insert(sessions).values({
      userId: user.id,
      tokenHash: hashToken(generateSessionToken()),
      expiresAt: new Date(Date.now() + 60000),
    });
    await service.adminReset(user.id, 'AdminPassword!123', true, user.id, org.id);
    const [updated] = await db.select().from(users).where(eq(users.id, user.id));
    expect(updated.mustChangePassword).toBe(true);
    const [session] = await db.select().from(sessions);
    expect(session.revokedAt).not.toBeNull();
  });

  it('rejects an admin reset for a user outside the active organization', async () => {
    const { user } = await seed();
    await db.insert(sessions).values({
      userId: user.id,
      tokenHash: hashToken(generateSessionToken()),
      expiresAt: new Date(Date.now() + 60000),
    });
    await expect(
      service.adminReset(user.id, 'AdminPassword!123', true, user.id, '00000000-0000-4000-8000-000000000000'),
    ).rejects.toThrow('User not found');
    const [unchanged] = await db.select().from(users).where(eq(users.id, user.id));
    expect(unchanged.mustChangePassword).toBe(false);
    const [session] = await db.select().from(sessions);
    expect(session.revokedAt).toBeNull();
  });
});