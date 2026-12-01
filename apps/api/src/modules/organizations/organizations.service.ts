import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { auditLogs, branches, memberships, membershipRoles, organizations, roles, sessions } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { isUniqueViolation } from '../../common/db-errors';
import { AuditService } from '../access/audit.service';
import { STARTER_ROLES } from '../access/starter-roles';
import { CreateOrganizationDto, UpdateOrganizationDto } from './dto';

@Injectable()
export class OrganizationsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async create(dto: CreateOrganizationDto, user: RequestUser) {
    const identifier = dto.businessIdentifier.trim().toUpperCase();
    const [existing] = await this.db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.businessIdentifier, identifier))
      .limit(1);
    if (existing) throw new ConflictException('Business identifier already in use');

    try {
      return await this.db.transaction(async (tx) => {
        const [organization] = await tx
          .insert(organizations)
          .values({
            name: dto.name.trim(),
            businessIdentifier: identifier,
            baseCurrency: dto.baseCurrency.trim().toUpperCase(),
            timezone: dto.timezone.trim(),
          })
          .returning();

        const insertedRoles = await tx
          .insert(roles)
          .values(
            Object.entries(STARTER_ROLES).map(([name, permissions]) => ({
              organizationId: organization.id,
              name,
              description: `Starter role: ${name}`,
              permissions,
            })),
          )
          .returning({ id: roles.id, name: roles.name });

        const [membership] = await tx
          .insert(memberships)
          .values({ organizationId: organization.id, userId: user.userId, status: 'active' })
          .returning();

        await tx.insert(branches).values({
          organizationId: organization.id,
          code: 'MAIN',
          name: 'Main',
          isDefault: true,
          status: 'active',
        });

        const ownerRole = insertedRoles.find((role) => role.name === 'Organization Owner');
        if (!ownerRole) throw new Error('Owner role was not created');
        await tx.insert(membershipRoles).values({
          membershipId: membership.id,
          roleId: ownerRole.id,
        });

        await tx.insert(auditLogs).values({
          organizationId: organization.id,
          actorId: user.userId,
          action: 'organization.created',
          entityType: 'organization',
          entityId: organization.id,
          summary: `Created organization ${organization.name}`,
        });

        return organization;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Business identifier already in use');
      }
      throw error;
    }
  }

  async listForUser(userId: string) {
    const memberRows = await this.db
      .select({ organizationId: memberships.organizationId })
      .from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.status, 'active')));
    if (memberRows.length === 0) return [];

    return this.db
      .select({
        id: organizations.id,
        name: organizations.name,
        businessIdentifier: organizations.businessIdentifier,
        baseCurrency: organizations.baseCurrency,
        timezone: organizations.timezone,
        status: organizations.status,
      })
      .from(organizations)
      .where(
        and(
          inArray(organizations.id, memberRows.map((row) => row.organizationId)),
          eq(organizations.status, 'active'),
        ),
      );
  }

  async update(organizationId: string, dto: UpdateOrganizationDto, user: RequestUser) {
    this.assertActiveOrganization(organizationId, user);

    const [updated] = await this.db
      .update(organizations)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.baseCurrency !== undefined
          ? { baseCurrency: dto.baseCurrency.trim().toUpperCase() }
          : {}),
        ...(dto.timezone !== undefined ? { timezone: dto.timezone.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(organizations.id, organizationId))
      .returning();

    if (!updated) throw new NotFoundException('Organization not found');

    await this.audit.record({
      organizationId,
      actorId: user.userId,
      action: 'organization.updated',
      entityType: 'organization',
      entityId: organizationId,
      summary: 'Organization settings updated',
    });

    return updated;
  }

  async activate(organizationId: string, user: RequestUser) {
    const [membership] = await this.db
      .select({ id: memberships.id })
      .from(memberships)
      .where(
        and(
          eq(memberships.userId, user.userId),
          eq(memberships.organizationId, organizationId),
          eq(memberships.status, 'active'),
        ),
      )
      .limit(1);
    if (!membership) throw new ForbiddenException('Organization is not available to this user');

    await this.db
      .update(sessions)
      .set({ activeOrganizationId: organizationId })
      .where(eq(sessions.id, user.sessionId));

    return { ok: true as const };
  }

  private assertActiveOrganization(organizationId: string, user: RequestUser) {
    if (user.activeOrganizationId !== organizationId) {
      throw new ForbiddenException('Organization is not the active context');
    }
  }
}
