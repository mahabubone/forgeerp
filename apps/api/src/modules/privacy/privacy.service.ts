import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { memberships, membershipRoles, sessions, users } from '../../db/schema';
import { AuditService } from '../access/audit.service';

@Injectable()
export class PrivacyService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async export(organizationId: string, userId: string) {
    const [user] = await this.db
      .select({ id: users.id, email: users.email, fullName: users.fullName, status: users.status, createdAt: users.createdAt })
      .from(users)
      .innerJoin(memberships, eq(memberships.userId, users.id))
      .where(and(eq(users.id, userId), eq(memberships.organizationId, organizationId)))
      .limit(1);
    if (!user) throw new NotFoundException('User not found in organization');
    const members = await this.db
      .select({ organizationId: memberships.organizationId, status: memberships.status })
      .from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.organizationId, organizationId)));
    const roles = await this.db
      .select({ roleId: membershipRoles.roleId })
      .from(membershipRoles)
      .innerJoin(memberships, eq(membershipRoles.membershipId, memberships.id))
      .where(and(eq(memberships.userId, userId), eq(memberships.organizationId, organizationId)));
    return { user, memberships: members, roles: roles.map((row) => row.roleId) };
  }

  async anonymize(organizationId: string, userId: string, actorId: string) {
    const [member] = await this.db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, userId)))
      .limit(1);
    if (!member) throw new NotFoundException('User not found in organization');
    await this.db.transaction(async (tx) => {
      await tx.update(users).set({
        email: `deleted-${userId}@invalid.local`,
        fullName: 'Deleted user',
        status: 'inactive',
        passwordHash: 'disabled',
        updatedAt: new Date(),
      }).where(eq(users.id, userId));
      await tx.update(memberships).set({ status: 'inactive', branchId: null, updatedAt: new Date() })
        .where(and(eq(memberships.userId, userId), eq(memberships.organizationId, organizationId)));
      await tx.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, userId));
    });
    await this.audit.record({
      organizationId,
      actorId,
      action: 'privacy.user_anonymized',
      entityType: 'user',
      entityId: userId,
      summary: 'Personal data anonymized',
    });
    return { ok: true as const };
  }
}
