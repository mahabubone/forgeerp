import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { emailVerificationTokens, sessions, users } from '../../db/schema';
import { generateSessionToken, hashToken } from '../../common/crypto';
import { AuditService } from '../access/audit.service';
import { EmailService } from '../email/email.service';
import { verificationLink } from '../email/email-templates';
import { isExpired, normalizedEmail, VERIFICATION_TTL_MS } from './email-verification-math';

@Injectable()
export class EmailVerificationService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(EmailService) private readonly email: EmailService,
  ) {}

  async issue(userId: string, email: string, mailOrgId?: string) {
    const normalized = normalizedEmail(email);
    const token = generateSessionToken();
    await this.db.insert(emailVerificationTokens).values({
      userId,
      email: normalized,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
    });
    if (mailOrgId) {
      try {
        await this.email.send(mailOrgId, {
          to: normalized,
          template: 'email_verification',
          values: {
            token,
            link: verificationLink(token, process.env.WEB_ORIGIN ?? 'http://localhost:5173'),
          },
        });
      } catch {
        // Generic response; token remains valid for resend.
      }
    }
    return { ok: true as const };
  }

  async verify(token: string) {
    const tokenHash = hashToken(token);
    const [record] = await this.db
      .select()
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.tokenHash, tokenHash))
      .limit(1);
    if (!record || record.usedAt || isExpired(record.expiresAt)) {
      throw new BadRequestException('Verification token is invalid or expired');
    }
    await this.db.transaction(async (tx) => {
      await tx
        .update(emailVerificationTokens)
        .set({ usedAt: new Date() })
        .where(eq(emailVerificationTokens.id, record.id));
      await tx
        .update(users)
        .set({ email: record.email, emailVerifiedAt: new Date(), updatedAt: new Date() })
        .where(eq(users.id, record.userId));
      await tx
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.userId, record.userId));
    });
    await this.audit.record({
      organizationId: null,
      actorId: record.userId,
      action: 'auth.email_verified',
      entityType: 'user',
      entityId: record.userId,
      summary: 'Email verified',
    });
    return { ok: true as const };
  }

  async isVerified(userId: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    return Boolean(user?.emailVerifiedAt);
  }
}