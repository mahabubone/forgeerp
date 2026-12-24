import { ForbiddenException, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { and, eq, gt, lt, ne, sql } from 'drizzle-orm';
import type { Response } from 'express';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  branches,
  demoSessions,
  demoWorkspaces,
  memberships,
  membershipRoles,
  organizations,
  roles,
  sessions,
  users,
} from '../../db/schema';
import { generateSessionToken, hashPassword, hashToken } from '../../common/crypto';
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from '../../common/context';
import { hashIp } from '../../common/transport-security';
import { STARTER_ROLES } from '../access/starter-roles';
import { seedNorthstarOrganization } from '../../db/seed-template';
import {
  DEMO_ADMIN_PERMISSIONS,
  DEMO_ROLE_PRESETS,
  DEMO_SALES_PERMISSIONS,
  isDemoRolePreset,
  type DemoRolePreset,
} from './role-presets';

const DEFAULT_TTL_MINUTES = 60;
const DEFAULT_MAX_ACTIVE = 10;
const DEFAULT_MAX_ACTIVE_PER_IP = 2;
const NOTICE = 'Portfolio demo — fictional data; no real transactions or messages.';

@Injectable()
export class DemoProvisioningService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  private ttlMs() {
    const minutes = Number(process.env.DEMO_TTL_MINUTES ?? DEFAULT_TTL_MINUTES);
    return (Number.isFinite(minutes) && minutes > 0 ? minutes : DEFAULT_TTL_MINUTES) * 60 * 1000;
  }

  private maxActive() {
    const max = Number(process.env.DEMO_MAX_ACTIVE_SESSIONS ?? DEFAULT_MAX_ACTIVE);
    return Number.isFinite(max) && max > 0 ? max : DEFAULT_MAX_ACTIVE;
  }

  private maxActivePerIp() {
    const max = Number(process.env.DEMO_MAX_ACTIVE_PER_IP ?? DEFAULT_MAX_ACTIVE_PER_IP);
    return Number.isFinite(max) && max > 0 ? max : DEFAULT_MAX_ACTIVE_PER_IP;
  }

  publicStatus() {
    return {
      notice: NOTICE,
      presets: Object.entries(DEMO_ROLE_PRESETS).map(([id, preset]) => ({ id, ...preset })),
      ttlMinutes: Math.round(this.ttlMs() / 60000),
    };
  }

  async start(ip: string, response: Response, roleParam?: unknown) {
    const role: DemoRolePreset = isDemoRolePreset(roleParam) ? roleParam : 'admin';
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.ttlMs());
    const ipHash = hashIp(ip);

    await this.cleanupExpired(now);
    const active = await this.db
      .select({ id: demoWorkspaces.id })
      .from(demoWorkspaces)
      .where(and(eq(demoWorkspaces.status, 'ACTIVE'), gt(demoWorkspaces.expiresAt, now)));
    if (active.length >= this.maxActive()) {
      throw new ServiceUnavailableException('Demo capacity reached. Please try again shortly.');
    }
    const activeForIp = await this.db
      .select({ id: demoWorkspaces.id })
      .from(demoWorkspaces)
      .where(
        and(
          eq(demoWorkspaces.status, 'ACTIVE'),
          eq(demoWorkspaces.createdIpHash, ipHash),
          gt(demoWorkspaces.expiresAt, now),
        ),
      );
    if (activeForIp.length >= this.maxActivePerIp()) {
      throw new ServiceUnavailableException('Active demo workspace limit reached for this network. End an existing session or try again later.');
    }

    const suffix = randomBytes(4).toString('hex');
    const demoEmail = `demo-${suffix}@demo.invalid`;
    const demoPasswordHash = await hashPassword(generateSessionToken());
    const organizationName = `Northstar Demo ${suffix}`;

    const created = await this.db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          email: demoEmail,
          passwordHash: demoPasswordHash,
          fullName: 'Demo Visitor',
          status: 'active',
          emailVerifiedAt: now,
        })
        .returning();
      const [organization] = await tx
        .insert(organizations)
        .values({
          name: organizationName,
          businessIdentifier: `DEMO-${suffix}`,
          baseCurrency: 'BDT',
          timezone: 'Asia/Dhaka',
        })
        .returning();
      await tx.insert(roles).values(
        Object.entries(STARTER_ROLES).map(([name, permissions]) => ({
          organizationId: organization.id,
          name,
          description: `Starter role: ${name}`,
          permissions,
        })),
      );
      const [demoAdminRole] = await tx
        .insert(roles)
        .values({
          organizationId: organization.id,
          name: 'Demo Administrator',
          description: 'Least-privilege demo administrator role',
          permissions: [...new Set(DEMO_ADMIN_PERMISSIONS)],
        })
        .returning();
      const [demoSalesRole] = await tx
        .insert(roles)
        .values({
          organizationId: organization.id,
          name: 'Demo Sales',
          description: 'Demo sales and simulated payment role',
          permissions: [...DEMO_SALES_PERMISSIONS],
        })
        .returning();
      await tx.insert(branches).values({
        organizationId: organization.id,
        code: 'MAIN',
        name: 'Main',
        isDefault: true,
        status: 'active',
      });
      const [membership] = await tx
        .insert(memberships)
        .values({ organizationId: organization.id, userId: user.id, status: 'active' })
        .returning();
      const initialRoleId =
        role === 'admin'
          ? demoAdminRole.id
          : role === 'sales'
            ? demoSalesRole.id
            : (
                await tx
                  .select({ id: roles.id })
                  .from(roles)
                  .where(
                    and(
                      eq(roles.organizationId, organization.id),
                      eq(roles.name, DEMO_ROLE_PRESETS[role].roleName),
                    ),
                  )
                  .limit(1)
              )[0].id;
      await tx.insert(membershipRoles).values({ membershipId: membership.id, roleId: initialRoleId });

      const [workspace] = await tx
        .insert(demoWorkspaces)
        .values({
          organizationId: organization.id,
          status: 'ACTIVE',
          createdIpHash: ipHash,
          expiresAt,
        })
        .returning();

      const token = generateSessionToken();
      const tokenHash = hashToken(token);
      await tx.insert(sessions).values({
        userId: user.id,
        tokenHash,
        activeOrganizationId: organization.id,
        expiresAt,
      });
      await tx.insert(demoSessions).values({
        workspaceId: workspace.id,
        userId: user.id,
        rolePreset: role,
        sessionTokenHash: tokenHash,
        expiresAt,
      });
      return { user, organization, workspace, token, tokenHash };
    });

    // Seed outside the provisioning transaction: individual workflows use their own transactions.
    await seedNorthstarOrganization(created.organization, created.user, {
      passwordHash: '',
      includeLocalDemoUsers: false,
    });

    response.cookie(SESSION_COOKIE, created.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: Math.min(SESSION_TTL_SECONDS * 1000, this.ttlMs()),
    });
    return {
      workspaceId: created.workspace.id,
      organizationName: created.organization.name,
      role,
      expiresAt: expiresAt.toISOString(),
      notice: NOTICE,
    };
  }

  async currentDemoSession(sessionId: string) {
    const [row] = await this.db
      .select({ demo: demoSessions })
      .from(demoSessions)
      .innerJoin(sessions, eq(sessions.tokenHash, demoSessions.sessionTokenHash))
      .where(eq(sessions.id, sessionId))
      .limit(1);
    if (!row) return null;
    if (row.demo.expiresAt.getTime() <= Date.now() || row.demo.revokedAt) return null;
    return row.demo;
  }

  async status(sessionId: string) {
    const session = await this.currentDemoSession(sessionId);
    if (!session) throw new ForbiddenException('Not an active demo session');
    const [workspace] = await this.db
      .select()
      .from(demoWorkspaces)
      .where(eq(demoWorkspaces.id, session.workspaceId))
      .limit(1);
    return {
      workspaceId: session.workspaceId,
      role: session.rolePreset,
      expiresAt: session.expiresAt.toISOString(),
      presets: Object.entries(DEMO_ROLE_PRESETS).map(([id, preset]) => ({ id, ...preset })),
      status: workspace?.status ?? 'ACTIVE',
      notice: NOTICE,
    };
  }

  async switchRole(sessionId: string, userId: string, organizationId: string, roleParam: unknown) {
    const session = await this.currentDemoSession(sessionId);
    if (!session || session.userId !== userId) throw new ForbiddenException('Not an active demo session');
    if (!isDemoRolePreset(roleParam)) throw new ForbiddenException('Unknown demo role preset');

    const [membership] = await this.db
      .select()
      .from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.organizationId, organizationId)))
      .limit(1);
    const [role] = await this.db
      .select()
      .from(roles)
      .where(
        and(
          eq(roles.organizationId, organizationId),
          eq(roles.name, DEMO_ROLE_PRESETS[roleParam].roleName),
        ),
      )
      .limit(1);
    if (!membership || !role) throw new ForbiddenException('Demo role is unavailable');

    await this.db.transaction(async (tx) => {
      await tx.delete(membershipRoles).where(eq(membershipRoles.membershipId, membership.id));
      await tx.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });
      await tx.update(demoSessions).set({ rolePreset: roleParam }).where(eq(demoSessions.id, session.id));
    });
    return this.status(sessionId);
  }

  async end(sessionId: string, response: Response) {
    const session = await this.currentDemoSession(sessionId);
    if (!session) throw new ForbiddenException('Not an active demo session');
    const [workspace] = await this.db
      .select({ id: demoWorkspaces.id, organizationId: demoWorkspaces.organizationId })
      .from(demoWorkspaces)
      .where(eq(demoWorkspaces.id, session.workspaceId))
      .limit(1);
    if (workspace) await this.teardownWorkspace(workspace.id, workspace.organizationId);
    await this.db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.id, sessionId));
    response.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true as const };
  }

  /** Idempotent, strictly demo-scoped cleanup. Never touches non-demo organizations. */
  async cleanupExpired(now = new Date()): Promise<{ workspaces: number; users: number }> {
    const expired = await this.db
      .select({ id: demoWorkspaces.id, organizationId: demoWorkspaces.organizationId })
      .from(demoWorkspaces)
      .where(and(eq(demoWorkspaces.status, 'ACTIVE'), lt(demoWorkspaces.expiresAt, now)));
    let cleanedWorkspaces = 0;
    let cleanedUsers = 0;
    for (const row of expired) {
      const result = await this.teardownWorkspace(row.id, row.organizationId);
      if (result.cleaned) cleanedWorkspaces += 1;
      cleanedUsers += result.users;
    }
    return { workspaces: cleanedWorkspaces, users: cleanedUsers };
  }

  private async teardownWorkspace(
    workspaceId: string,
    organizationId: string,
  ): Promise<{ cleaned: boolean; users: number }> {
    return this.db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(demoWorkspaces)
        .where(eq(demoWorkspaces.id, workspaceId))
        .for('update');
      if (!current || current.status !== 'ACTIVE') return { cleaned: false, users: 0 };
      const demoUserIds = await tx
        .select({ userId: demoSessions.userId })
        .from(demoSessions)
        .where(eq(demoSessions.workspaceId, workspaceId));
      await tx.update(demoSessions).set({ revokedAt: new Date() }).where(eq(demoSessions.workspaceId, workspaceId));
      // Mark this demo org for the narrow append-only audit trigger exception,
      // then tear down tenant rows via the reviewed FK-safe SQL function.
      await tx.execute(
        sql`INSERT INTO demo_cleanup_markers (organization_id) VALUES (${organizationId}::uuid) ON CONFLICT DO NOTHING`,
      );
      await tx.execute(sql`SELECT cleanup_demo_organization(${organizationId}::uuid)`);
      await tx.execute(sql`DELETE FROM demo_cleanup_markers WHERE organization_id = ${organizationId}::uuid`);
      await tx
        .update(demoWorkspaces)
        .set({ status: 'CLEANED', cleanedAt: new Date() })
        .where(eq(demoWorkspaces.id, workspaceId));
      let anonymizedUsers = 0;
      for (const { userId } of demoUserIds) {
        const remaining = await tx
          .select({ id: memberships.id })
          .from(memberships)
          .where(eq(memberships.userId, userId))
          .limit(1);
        if (remaining.length === 0) {
          // Anonymize rather than delete the user: audit_logs.actor_id remains
          // append-only while all personal data is removed.
          await tx
            .update(sessions)
            .set({ revokedAt: new Date() })
            .where(eq(sessions.userId, userId));
          await tx
            .update(users)
            .set({
              email: `deleted-${userId}@invalid.local`,
              fullName: 'Deleted demo visitor',
              status: 'inactive',
              passwordHash: 'disabled',
            })
            .where(and(eq(users.id, userId), ne(users.email, 'admin@forgerp.local')));
          anonymizedUsers += 1;
        }
      }
      await tx.delete(demoSessions).where(eq(demoSessions.workspaceId, workspaceId));
      return { cleaned: true, users: anonymizedUsers };
    });
  }
}
