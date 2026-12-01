import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { membershipRoles, memberships, roles, users } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from './audit.service';
import { InviteMemberDto, UpdateMemberDto } from './dto';

@Injectable()
export class MembersService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async list(organizationId: string) {
    const rows = await this.db
      .select({
        membershipId: memberships.id,
        userId: users.id,
        email: users.email,
        fullName: users.fullName,
        status: memberships.status,
        createdAt: memberships.createdAt,
      })
      .from(memberships)
      .innerJoin(users, eq(memberships.userId, users.id))
      .where(eq(memberships.organizationId, organizationId));

    const roleRows = await this.db
      .select({ id: roles.id, name: roles.name })
      .from(roles)
      .where(eq(roles.organizationId, organizationId));
    const roleNames = new Map(roleRows.map((role) => [role.id, role.name]));

    const assignments = rows.length
      ? await this.db
          .select({ membershipId: membershipRoles.membershipId, roleId: membershipRoles.roleId })
          .from(membershipRoles)
          .where(
            inArray(
              membershipRoles.membershipId,
              rows.map((row) => row.membershipId),
            ),
          )
      : [];

    return rows.map((row) => ({
      userId: row.userId,
      email: row.email,
      fullName: row.fullName,
      status: row.status,
      createdAt: row.createdAt,
      roles: assignments
        .filter((assignment) => assignment.membershipId === row.membershipId)
        .map((assignment) => ({
          id: assignment.roleId,
          name: roleNames.get(assignment.roleId) ?? 'Unknown role',
        })),
    }));
  }

  async invite(organizationId: string, dto: InviteMemberDto, actor: RequestUser) {
    const email = dto.email.trim().toLowerCase();
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user) throw new BadRequestException('No user exists with that email');

    const [existing] = await this.db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, user.id)))
      .limit(1);
    if (existing) throw new ConflictException('User is already a member of this organization');

    await this.assertRolesBelongToOrganization(organizationId, dto.roleIds);

    const membership = await this.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(memberships)
        .values({ organizationId, userId: user.id, status: 'active' })
        .returning();
      await tx
        .insert(membershipRoles)
        .values(dto.roleIds.map((roleId) => ({ membershipId: created.id, roleId })));
      return created;
    });

    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'membership.created',
      entityType: 'membership',
      entityId: membership.id,
      summary: `Invited ${email}`,
    });

    const [result] = await this.byMembershipId(membership.id);
    return result;
  }

  async update(
    organizationId: string,
    targetUserId: string,
    dto: UpdateMemberDto,
    actor: RequestUser,
  ) {
    const [membership] = await this.db
      .select()
      .from(memberships)
      .where(
        and(eq(memberships.organizationId, organizationId), eq(memberships.userId, targetUserId)),
      )
      .limit(1);
    if (!membership) throw new NotFoundException('Member not found');

    if (dto.status === 'inactive' && targetUserId === actor.userId) {
      throw new BadRequestException('You cannot deactivate your own membership');
    }
    if (dto.roleIds) await this.assertRolesBelongToOrganization(organizationId, dto.roleIds);

    await this.db.transaction(async (tx) => {
      await tx
        .update(memberships)
        .set({ ...(dto.status ? { status: dto.status } : {}), updatedAt: new Date() })
        .where(eq(memberships.id, membership.id));
      if (dto.roleIds) {
        await tx.delete(membershipRoles).where(eq(membershipRoles.membershipId, membership.id));
        await tx
          .insert(membershipRoles)
          .values(dto.roleIds.map((roleId) => ({ membershipId: membership.id, roleId })));
      }
    });

    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'membership.updated',
      entityType: 'membership',
      entityId: membership.id,
      summary: 'Membership status or roles updated',
    });

    const [result] = await this.byMembershipId(membership.id);
    return result;
  }

  private async byMembershipId(membershipId: string) {
    const rows = await this.db
      .select({
        membershipId: memberships.id,
        userId: users.id,
        email: users.email,
        fullName: users.fullName,
        status: memberships.status,
        createdAt: memberships.createdAt,
      })
      .from(memberships)
      .innerJoin(users, eq(memberships.userId, users.id))
      .where(eq(memberships.id, membershipId));
    const assignments = await this.db
      .select({ roleId: membershipRoles.roleId })
      .from(membershipRoles)
      .where(eq(membershipRoles.membershipId, membershipId));
    const roleRows = assignments.length
      ? await this.db
          .select({ id: roles.id, name: roles.name })
          .from(roles)
          .where(
            inArray(
              roles.id,
              assignments.map((assignment) => assignment.roleId),
            ),
          )
      : [];
    const roleNames = new Map(roleRows.map((role) => [role.id, role.name]));

    return rows.map((row) => ({
      userId: row.userId,
      email: row.email,
      fullName: row.fullName,
      status: row.status,
      createdAt: row.createdAt,
      roles: assignments.map((assignment) => ({
        id: assignment.roleId,
        name: roleNames.get(assignment.roleId) ?? 'Unknown role',
      })),
    }));
  }

  private async assertRolesBelongToOrganization(organizationId: string, roleIds: string[]) {
    const found = await this.db
      .select({ id: roles.id })
      .from(roles)
      .where(and(eq(roles.organizationId, organizationId), inArray(roles.id, roleIds)));
    if (found.length !== new Set(roleIds).size) {
      throw new BadRequestException('One or more roles do not belong to this organization');
    }
  }
}
