import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import type { Response } from 'express';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { memberships, organizations, sessions, users } from '../../db/schema';
import { generateSessionToken, hashToken, verifyPassword } from '../../common/crypto';
import { RequestUser, SESSION_COOKIE, SESSION_TTL_SECONDS } from '../../common/context';
import { LoginDto } from './dto';

@Injectable()
export class AuthService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async login(dto: LoginDto, response: Response): Promise<{ ok: true }> {
    const email = dto.email.trim().toLowerCase();
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);

    const passwordValid = user ? await verifyPassword(dto.password, user.passwordHash) : false;
    if (!user || !passwordValid || user.status !== 'active') {
      throw new UnauthorizedException('Invalid credentials');
    }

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

    response.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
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
      },
      activeOrganizationId: user.activeOrganizationId,
      organizations: availableOrganizations,
      permissions: user.permissions,
    };
  }
}
