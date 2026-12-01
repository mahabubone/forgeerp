import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { roles } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { ALL_PERMISSIONS } from './starter-roles';
import { AuditService } from './audit.service';
import { CreateRoleDto, UpdateRoleDto } from './dto';

@Injectable()
export class RolesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  list(organizationId: string) {
    return this.db.select().from(roles).where(eq(roles.organizationId, organizationId));
  }

  async create(organizationId: string, dto: CreateRoleDto, actor: RequestUser) {
    this.assertKnownPermissions(dto.permissions);
    const [created] = await this.db
      .insert(roles)
      .values({
        organizationId,
        name: dto.name.trim(),
        description: dto.description?.trim() ?? null,
        permissions: dto.permissions,
      })
      .returning();

    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'role.created',
      entityType: 'role',
      entityId: created.id,
      summary: `Created role ${created.name}`,
    });
    return created;
  }

  async update(organizationId: string, roleId: string, dto: UpdateRoleDto, actor: RequestUser) {
    const [role] = await this.db
      .select()
      .from(roles)
      .where(and(eq(roles.id, roleId), eq(roles.organizationId, organizationId)))
      .limit(1);
    if (!role) throw new NotFoundException('Role not found');
    if (dto.permissions) this.assertKnownPermissions(dto.permissions);

    const [updated] = await this.db
      .update(roles)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.permissions !== undefined ? { permissions: dto.permissions } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(roles.id, roleId))
      .returning();

    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'role.updated',
      entityType: 'role',
      entityId: roleId,
      summary: 'Role definition updated',
    });
    return updated;
  }

  private assertKnownPermissions(permissions: string[]) {
    const allowed = new Set<string>(ALL_PERMISSIONS);
    const unknown = permissions.filter((permission) => !allowed.has(permission));
    if (unknown.length) {
      throw new BadRequestException(`Unknown permissions: ${unknown.join(', ')}`);
    }
  }
}
