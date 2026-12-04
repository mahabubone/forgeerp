import { BadRequestException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { mfaRecoveryCodes, mfaSettings } from '../../db/schema';
import { hashToken } from '../../common/crypto';
import { AuditService } from '../access/audit.service';
import { generateMfaSecret, generateRecoveryCodes, verifyTotp } from './mfa-math';

@Injectable()
export class MfaService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async enroll(userId: string) {
    const secret = generateMfaSecret();
    await this.db
      .insert(mfaSettings)
      .values({ userId, secret })
      .onConflictDoUpdate({ target: mfaSettings.userId, set: { secret, enabledAt: null } });
    return { secret, otpauthUri: `otpauth://totp/ForgeERP:${userId}?secret=${secret}&issuer=ForgeERP` };
  }

  async verifyEnrollment(userId: string, code: string) {
    const [settings] = await this.db.select().from(mfaSettings).where(eq(mfaSettings.userId, userId)).limit(1);
    if (!settings || !verifyTotp(settings.secret, code)) throw new BadRequestException('Invalid authenticator code');
    await this.db.update(mfaSettings).set({ enabledAt: new Date() }).where(eq(mfaSettings.userId, userId));

    await this.db.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, userId));
    const codes = generateRecoveryCodes();
    await this.db.insert(mfaRecoveryCodes).values(
      codes.map((value) => ({ userId, codeHash: hashToken(value) })),
    );
    await this.audit.record({
      organizationId: null,
      actorId: userId,
      action: 'auth.mfa_enabled',
      entityType: 'user',
      entityId: userId,
      summary: 'MFA enabled',
    });
    return { recoveryCodes: codes };
  }

  async status(userId: string) {
    const [settings] = await this.db.select().from(mfaSettings).where(eq(mfaSettings.userId, userId)).limit(1);
    return { enabled: Boolean(settings?.enabledAt) };
  }

  async verifySignIn(userId: string, code: string, sessionId?: string) {
    const [settings] = await this.db.select().from(mfaSettings).where(eq(mfaSettings.userId, userId)).limit(1);
    const hash = hashToken(code);
    const [recovery] = await this.db
      .select()
      .from(mfaRecoveryCodes)
      .where(and(eq(mfaRecoveryCodes.userId, userId), eq(mfaRecoveryCodes.codeHash, hash), isNull(mfaRecoveryCodes.usedAt)))
      .limit(1);

    if (recovery) {
      await this.db.update(mfaRecoveryCodes).set({ usedAt: new Date() }).where(eq(mfaRecoveryCodes.id, recovery.id));
      await this.audit.record({
        organizationId: null,
        actorId: userId,
        action: 'auth.mfa_recovery_used',
        entityType: 'user',
        entityId: userId,
        summary: 'MFA recovery code used',
      });
      return { ok: true as const };
    }

    if (!settings?.enabledAt || !verifyTotp(settings.secret, code)) {
      throw new UnauthorizedException('Invalid second factor');
    }
    if (sessionId) {
      await this.audit.record({
        organizationId: null,
        actorId: userId,
        action: 'auth.mfa_verified',
        entityType: 'user',
        entityId: userId,
        summary: 'MFA verified',
      });
    }
    return { ok: true as const };
  }

  async disable(userId: string) {
    await this.db.delete(mfaSettings).where(eq(mfaSettings.userId, userId));
    await this.db.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, userId));
    await this.audit.record({
      organizationId: null,
      actorId: userId,
      action: 'auth.mfa_disabled',
      entityType: 'user',
      entityId: userId,
      summary: 'MFA disabled',
    });
    return { ok: true as const };
  }
}