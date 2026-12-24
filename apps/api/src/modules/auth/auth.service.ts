import { ForbiddenException, Inject, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { isLocked, lockoutUntil, shouldLock } from './login-hardening';
import { AuditService } from '../access/audit.service';
import { LoginThrottleService } from './login-throttle.service';
import { hashIp } from '../../common/transport-security';
import type { Response } from 'express';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { memberships, organizations, sessions, users } from '../../db/schema';
import { generateSessionToken, hashToken, verifyPassword } from '../../common/crypto';
import { RequestUser, SESSION_COOKIE, SESSION_TTL_SECONDS } from '../../common/context';
import { LoginDto } from './dto';
import { MfaService } from './mfa.service';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(LoginThrottleService) private readonly throttle: LoginThrottleService,
    @Inject(MfaService) private readonly mfa: MfaService,
  ) {}

  async login(dto: LoginDto, response: Response, ip = '0.0.0.0'): Promise<{ ok: true }> {
    const email = dto.email.trim().toLowerCase();
    const ipHash = hashIp(ip);
    if (await this.throttle.isThrottled(ipHash)) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);

    const passwordValid = user ? await verifyPassword(dto.password, user.passwordHash) : false;
    if (user && isLocked(user.lockedUntil)) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (!user || !passwordValid || user.status !== 'active') {
      await this.throttle.recordFailure(ipHash);
      if (user) {
        const failed = user.failedLoginCount + 1;
        await this.db
          .update(users)
          .set({
            failedLoginCount: failed,
            lockedUntil: shouldLock(failed) ? lockoutUntil() : null,
          })
          .where(eq(users.id, user.id));
      }
      await this.audit.record({
        organizationId: null,
        actorId: user?.id ?? null,
        action: 'auth.login_failed',
        entityType: 'user',
        entityId: user?.id ?? null,
        summary: 'Failed login',
      });
      throw new UnauthorizedException('Invalid credentials');
    }
    const { enabled: mfaEnabled } = await this.mfa.status(user.id);
    if (mfaEnabled) {
      if (!dto.mfaCode) {
        throw new ForbiddenException({ message: 'MFA code required', code: 'MFA_REQUIRED' });
      }
      try {
        await this.mfa.verifySignIn(user.id, dto.mfaCode);
      } catch {
        await this.throttle.recordFailure(ipHash);
        await this.audit.record({
          organizationId: null,
          actorId: user.id,
          action: 'auth.login_failed',
          entityType: 'user',
          entityId: user.id,
          summary: 'Failed MFA verification',
        });
        throw new UnauthorizedException('Invalid credentials');
      }
    }

    await this.db
      .update(users)
      .set({ failedLoginCount: 0, lockedUntil: null })
      .where(eq(users.id, user.id));
    await this.audit.record({
      organizationId: null,
      actorId: user.id,
      action: 'auth.login_succeeded',
      entityType: 'user',
      entityId: user.id,
      summary: 'Login succeeded',
    });

    const [firstMembership] = await this.db
      .select()
      .from(memberships)
      .where(and(eq(memberships.userId, user.id), eq(memberships.status, 'active')))
      .limit(1);

    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
    await this.db.insert(sessions).values({
      userId: user.id,
      tokenHash: hashToken(token),
      activeOrganizationId: firstMembership?.organizationId ?? null,
      expiresAt,
    });

    response.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_TTL_SECONDS * 1000,
    });

    return { ok: true };
  }

  async logout(user: RequestUser, response: Response): Promise<{ ok: true }> {
    await this.db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.id, user.sessionId));
    await this.audit.record({
      organizationId: user.activeOrganizationId,
      actorId: user.userId,
      action: 'auth.logout',
      entityType: 'user',
      entityId: user.userId,
      summary: 'Logout',
    });

    response.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  }

  async listSessions(userId: string, currentSessionId: string) {
    const rows = await this.db
      .select({
        id: sessions.id,
        activeOrganizationId: sessions.activeOrganizationId,
        expiresAt: sessions.expiresAt,
        createdAt: sessions.createdAt,
        revokedAt: sessions.revokedAt,
      })
      .from(sessions)
      .where(eq(sessions.userId, userId));
    return rows.map((row) => ({ ...row, current: row.id === currentSessionId }));
  }

  async revokeSession(userId: string, sessionId: string) {
    const [session] = await this.db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)))
      .limit(1);
    if (!session) throw new NotFoundException('Session not found');
    await this.db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, sessionId));
    return { ok: true as const };
  }

  async revokeAllSessions(userId: string, _currentSessionId: string) {
    await this.db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.userId, userId));
    await this.audit.record({
      organizationId: null,
      actorId: userId,
      action: 'auth.sessions_revoked',
      entityType: 'user',
      entityId: userId,
      summary: 'All other sessions revoked',
    });
    return { ok: true as const };
  }

  async unlock(userId: string, actorId: string) {
    await this.db
      .update(users)
      .set({ failedLoginCount: 0, lockedUntil: null })
      .where(eq(users.id, userId));
    await this.audit.record({
      organizationId: null,
      actorId,
      action: 'auth.account_unlocked',
      entityType: 'user',
      entityId: userId,
      summary: 'Account unlocked',
    });
    return { ok: true as const };
  }

  async me(user: RequestUser) {
    const [account] = await this.db.select().from(users).where(eq(users.id, user.userId)).limit(1);
    const memberRows = await this.db
      .select({ organizationId: memberships.organizationId })
      .from(memberships)
      .where(and(eq(memberships.userId, user.userId), eq(memberships.status, 'active')));

    const organizationIds = memberRows.map((row) => row.organizationId);
    const availableOrganizations = organizationIds.length
      ? await this.db
          .select({
            id: organizations.id,
            name: organizations.name,
            businessIdentifier: organizations.businessIdentifier,
            status: organizations.status,
          })
          .from(organizations)
          .where(
            and(inArray(organizations.id, organizationIds), eq(organizations.status, 'active')),
          )
      : [];

    return {
      user: {
        id: account?.id ?? user.userId,
        email: account?.email ?? user.email,
        fullName: account?.fullName ?? '',
        emailVerified: Boolean(account?.emailVerifiedAt),
      },
      activeOrganizationId: user.activeOrganizationId,
      organizations: availableOrganizations,
      permissions: user.permissions,
    };
  }
}
