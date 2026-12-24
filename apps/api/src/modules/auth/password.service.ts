import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { memberships, passwordResetTokens, sessions, users } from '../../db/schema';
import { hashPassword, generateSessionToken, hashToken, verifyPassword } from '../../common/crypto';
import { AuditService } from '../access/audit.service';
import { EmailVerificationService } from './email-verification.service';
import { EmailService } from '../email/email.service';
import { isExpired, isStrongPassword } from './password-policy';

const RESET_TTL_MS = 60 * 60 * 1000;

@Injectable()
export class PasswordService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(EmailService) private readonly email: EmailService,
    @Inject(EmailVerificationService) private readonly verification: EmailVerificationService,
  ) {}

  async change(userId: string, currentPassword: string, newPassword: string) {
    if (!isStrongPassword(newPassword)) throw new BadRequestException('Password does not meet the policy');
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.db
      .update(users)
      .set({ passwordHash: await hashPassword(newPassword), passwordChangedAt: new Date(), mustChangePassword: false })
      .where(eq(users.id, userId));
    await this.audit.record({
      organizationId: null,
      actorId: userId,
      action: 'auth.password_changed',
      entityType: 'user',
      entityId: userId,
      summary: 'Password changed',
    });
    return { ok: true as const };
  }

  async forgot(email: string) {
    const normalized = email.trim().toLowerCase();
    const [user] = await this.db.select().from(users).where(eq(users.email, normalized)).limit(1);
    if (user && (await this.verification.isVerified(user.id))) {
      const token = generateSessionToken();
      const [membership] = await this.db
        .select({ organizationId: memberships.organizationId })
        .from(memberships)
        .where(eq(memberships.userId, user.id))
        .limit(1);
      await this.db.insert(passwordResetTokens).values({
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + RESET_TTL_MS),
      });
      try {
        await this.email.send(membership?.organizationId ?? '00000000-0000-4000-8000-000000000000', {
          to: user.email,
          template: 'password_reset',
          values: { token },
        });
      } catch {
        // Generic response; token remains valid for retry if email is configured later.
      }
      await this.audit.record({
        organizationId: null,
        actorId: user.id,
        action: 'auth.password_reset_requested',
        entityType: 'user',
        entityId: user.id,
        summary: 'Password reset requested',
      });
    }
    return { ok: true as const };
  }

  async reset(token: string, newPassword: string) {
    if (!isStrongPassword(newPassword)) throw new BadRequestException('Password does not meet the policy');
    const tokenHash = hashToken(token);
    const [record] = await this.db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash))
      .limit(1);
    if (!record || record.usedAt || isExpired(record.expiresAt)) {
      throw new BadRequestException('Reset token is invalid or expired');
    }
    await this.db.transaction(async (tx) => {
      await tx.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, record.id));
      await tx
        .update(users)
        .set({ passwordHash: await hashPassword(newPassword), passwordChangedAt: new Date(), mustChangePassword: false })
        .where(eq(users.id, record.userId));
      await tx.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, record.userId));
    });
    await this.audit.record({
      organizationId: null,
      actorId: record.userId,
      action: 'auth.password_reset_completed',
      entityType: 'user',
      entityId: record.userId,
      summary: 'Password reset completed',
    });
    return { ok: true as const };
  }

  async adminReset(
    userId: string,
    newPassword: string,
    mustChangePassword: boolean,
    actorId: string,
    organizationId: string,
  ) {
    if (!isStrongPassword(newPassword)) throw new BadRequestException('Password does not meet the policy');
    const [member] = await this.db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.organizationId, organizationId)))
      .limit(1);
    if (!member) throw new NotFoundException('User not found');
    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash: await hashPassword(newPassword), passwordChangedAt: new Date(), mustChangePassword })
        .where(eq(users.id, userId));
      await tx.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, userId));
    });
    await this.audit.record({
      organizationId,
      actorId,
      action: 'auth.password_reset_by_admin',
      entityType: 'user',
      entityId: userId,
      summary: 'Password reset by administrator',
    });
    return { ok: true as const };
  }
}