import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../db/database.module';
import type { Database } from '../db/client';
import { memberships, sessions, users } from '../db/schema';
import { resolvePermissions } from '../modules/access/permissions';
import { hashToken } from './crypto';
import { AuthedRequest, SESSION_COOKIE } from './context';
import { PERMISSION_KEY } from './decorators';

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = readCookie(request.headers.cookie, SESSION_COOKIE);
    if (!token) throw new UnauthorizedException('Authentication required');

    const [session] = await this.db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.tokenHash, hashToken(token)),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, new Date()),
        ),
      )
      .limit(1);
    if (!session) throw new UnauthorizedException('Authentication required');

    const [user] = await this.db.select().from(users).where(eq(users.id, session.userId)).limit(1);
    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('Authentication required');
    }

    let membershipId: string | null = null;
    let branchId: string | null = null;
    let permissions: string[] = [];
    if (session.activeOrganizationId) {
      const [membership] = await this.db
        .select()
        .from(memberships)
        .where(
          and(
            eq(memberships.userId, user.id),
            eq(memberships.organizationId, session.activeOrganizationId),
            eq(memberships.status, 'active'),
          ),
        )
        .limit(1);
      if (membership) {
        membershipId = membership.id;
        branchId = membership.branchId;
        permissions = await resolvePermissions(this.db, membership.id);
      }
    }

    request.user = {
      userId: user.id,
      email: user.email,
      sessionId: session.id,
      activeOrganizationId: session.activeOrganizationId,
      membershipId,
      branchId,
      mustChangePassword: user.mustChangePassword,
      permissions,
    };

    const path = request.url.split('?')[0];
    const allowed = ['/api/v1/auth/password/change', '/api/v1/auth/logout', '/api/v1/auth/me'];
    if (user.mustChangePassword && !allowed.includes(path)) {
      throw new ForbiddenException('Password change required');
    }
    return true;
  }
}

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string | undefined>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required) return true;

    const request = context.switchToHttp().getRequest<AuthedRequest>();
    if (!request.user?.permissions.includes(required)) {
      throw new ForbiddenException('Insufficient permission');
    }
    return true;
  }
}
