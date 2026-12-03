import { beforeEach, describe, expect, it } from 'vitest';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { mfaRecoveryCodes, mfaSettings, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { AuditService } from '../../src/modules/access/audit.service';
import { MfaService } from '../../src/modules/auth/mfa.service';
import { totp } from '../../src/modules/auth/mfa-math';
import { resetDatabase } from '../helpers';

const service = new MfaService(db, new AuditService(db));

async function seed() {
  const [user] = await db.insert(users).values({
    email: `mfa-${Math.random().toString(36).slice(2)}@test.local`,
    passwordHash: await hashPassword('Password!123'),
    fullName: 'MFA',
  }).returning();
  return user;
}

describe('MFA (integration)', () => {
  beforeEach(resetDatabase);

  it('enrolls, verifies with a TOTP code, and issues recovery codes', async () => {
    const user = await seed();
    const { secret } = await service.enroll(user.id);
    await expect(service.verifyEnrollment(user.id, '000000')).rejects.toThrow('Invalid authenticator code');
    const result = await service.verifyEnrollment(user.id, totp(secret));
    expect(result.recoveryCodes).toHaveLength(8);
    const [settings] = await db.select().from(mfaSettings).where(eq(mfaSettings.userId, user.id));
    expect(settings.enabledAt).not.toBeNull();
    const codes = await db.select().from(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, user.id));
    expect(codes).toHaveLength(8);
  });

  it('verifies sign-in with TOTP and consumes a recovery code once', async () => {
    const user = await seed();
    const { secret } = await service.enroll(user.id);
    const { recoveryCodes } = await service.verifyEnrollment(user.id, totp(secret));

    await expect(service.verifySignIn(user.id, totp(secret))).resolves.toEqual({ ok: true });
    await expect(service.verifySignIn(user.id, recoveryCodes[0])).resolves.toEqual({ ok: true });
    await expect(service.verifySignIn(user.id, recoveryCodes[0])).rejects.toThrow('Invalid second factor');
    const [used] = await db
      .select()
      .from(mfaRecoveryCodes)
      .where(and(eq(mfaRecoveryCodes.userId, user.id), isNull(mfaRecoveryCodes.usedAt)));
    expect(used).toBeDefined();
  });

  it('disables MFA and deletes recovery codes', async () => {
    const user = await seed();
    const { secret } = await service.enroll(user.id);
    await service.verifyEnrollment(user.id, totp(secret));
    await service.disable(user.id);
    expect(await service.status(user.id)).toEqual({ enabled: false });
    expect(await db.select().from(mfaRecoveryCodes)).toHaveLength(0);
  });
});