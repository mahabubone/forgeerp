import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { hashPassword, generateSessionToken } from '../../common/crypto';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { membershipRoles, memberships, roles, users } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from './audit.service';
import { EmailVerificationService } from '../auth/email-verification.service';
import { InviteMemberDto, UpdateMemberDto } from './dto';
import { InviteNewMemberDto, UpdateProfileDto } from './user-dto';

@Injectable()
export class MembersService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(EmailVerificationService) private readonly verification: EmailVerificationService,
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

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const email = dto.email.trim().toLowerCase();
    const [existing] = await this.db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(and(eq(users.email, email), eq(users.id, userId)))
      .limit(1);
    if (!existing) {
      const [taken] = await this.db.select({ id: users.id, email: users.email }).from(users).where(eq(users.email, email)).limit(1);
      if (taken) throw new ConflictException('Email already in use');
    }
    const [updated] = await this.db
      .update(users)
      .set({ email, emailVerifiedAt: null, fullName: dto.fullName.trim(), updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (dto.email !== undefined && dto.email.trim().toLowerCase() !== existing?.email) {
      await this.verification.issue(userId, email);
      await this.db
        .update((await import('../../db/schema')).sessions)
        .set({ revokedAt: new Date() })
        .where(eq((await import('../../db/schema')).sessions.userId, userId));
    }
    return { userId: updated.id, email: updated.email, fullName: updated.fullName };
  }

  async inviteNew(organizationId: string, dto: InviteNewMemberDto, _actor: RequestUser) {
    const email = dto.email.trim().toLowerCase();
    const [existingUser] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existingUser) throw new ConflictException('A user with that email already exists');
    await this.assertRolesBelongToOrganization(organizationId, dto.roleIds);

    const created = await this.db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({
          email,
          fullName: dto.fullName.trim(),
          passwordHash: await hashPassword(generateSessionToken()),
          mustChangePassword: true,
          emailVerifiedAt: null,
        })
        .returning();
      const [membership] = await tx
        .insert(memberships)
        .values({ organizationId, userId: user.id, status: 'active' })
        .returning();
      await tx
        .insert(membershipRoles)
        .values(dto.roleIds.map((roleId: string) => ({ membershipId: membership.id, roleId })));
      return { user, membership };
    });
    // Network/SMTP call must not hold an open database transaction.
    await this.verification.issue(created.user.id, created.user.email, organizationId);
    return {
      userId: created.user.id,
      email: created.user.email,
      fullName: created.user.fullName,
      status: created.membership.status,
    };
  }

  async deactivateUser(organizationId: string, targetUserId: string, actor: RequestUser) {
    await this.assertNotLastAdmin(organizationId, targetUserId);
    const [targetMembership] = await this.db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, targetUserId)))
      .limit(1);
    if (!targetMembership) throw new NotFoundException('Member not found');

    const otherActive = await this.db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.userId, targetUserId), eq(memberships.status, 'active')))
      .limit(2);
    const hasOtherOrganization = otherActive.some((row) => row.id !== targetMembership.id);

    await this.db.transaction(async (tx) => {
      await tx
        .update(memberships)
        .set({ status: 'inactive', updatedAt: new Date() })
        .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, targetUserId)));
      if (!hasOtherOrganization) {
        await tx
          .update(users)
          .set({ status: 'inactive', updatedAt: new Date() })
          .where(eq(users.id, targetUserId));
        await tx
          .update((await import('../../db/schema')).sessions)
          .set({ revokedAt: new Date() })
          .where(eq((await import('../../db/schema')).sessions.userId, targetUserId));
      } else {
        // Do not lock out a user's other organizations; revoke only sessions for this org.
        await tx
          .update((await import('../../db/schema')).sessions)
          .set({ revokedAt: new Date() })
          .where(
            and(
              eq((await import('../../db/schema')).sessions.userId, targetUserId),
              eq((await import('../../db/schema')).sessions.activeOrganizationId, organizationId),
            ),
          );
      }
    });
    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'user.deactivated',
      entityType: 'user',
      entityId: targetUserId,
      summary: 'User deactivated',
    });
    return { ok: true as const };
  }

  private async assertNotLastAdmin(organizationId: string, targetUserId: string) {
    const ownerRole = await this.db
      .select({ id: roles.id })
      .from(roles)
      .where(and(eq(roles.organizationId, organizationId), eq(roles.name, 'Organization Owner')))
      .limit(1);
    if (!ownerRole.length) return;
    const owners = await this.db
      .select({ userId: memberships.userId })
      .from(membershipRoles)
      .innerJoin(memberships, eq(membershipRoles.membershipId, memberships.id))
      .where(
        and(
          eq(memberships.organizationId, organizationId),
          eq(memberships.status, 'active'),
          eq(membershipRoles.roleId, ownerRole[0].id),
        ),
      );
    if (owners.length === 1 && owners[0].userId === targetUserId) {
      throw new BadRequestException('Cannot deactivate the last organization owner');
    }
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
          .values(dto.roleIds.map((roleId: string) => ({ membershipId: membership.id, roleId })));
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
