import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { locations, warehouses } from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { CreateLocationDto, CreateWarehouseDto, UpdateLocationDto, UpdateWarehouseDto } from './dto';

@Injectable()
export class WarehousesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  list(organizationId: string, status?: string, scopeBranchId: string | null = null) {
    const conditions = [eq(warehouses.organizationId, organizationId)];
    if (status) conditions.push(eq(warehouses.status, status));
    if (scopeBranchId) conditions.push(eq(warehouses.branchId, scopeBranchId));
    return this.db.select().from(warehouses).where(and(...conditions));
  }

  async create(organizationId: string, dto: CreateWarehouseDto, actor: RequestUser) {
    try {
      const [created] = await this.db
        .insert(warehouses)
        .values({
          organizationId,
          branchId: actor.branchId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name.trim(),
          address: dto.address ?? {},
          notes: dto.notes?.trim() ?? null,
        })
        .returning();
      await this.audit.record({
        organizationId,
        actorId: actor.userId,
        action: 'warehouse.created',
        entityType: 'warehouse',
        entityId: created.id,
        summary: `Created warehouse ${created.code}`,
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Warehouse code already in use');
      throw error;
    }
  }

  async update(organizationId: string, id: string, dto: UpdateWarehouseDto, actor: RequestUser) {
    const [existing] = await this.db
      .select()
      .from(warehouses)
      .where(eq(warehouses.id, id))
      .limit(1);
    if (!existing) throw new NotFoundException('Warehouse not found');
    if (existing.organizationId !== organizationId) {
      throw new ForbiddenException('Warehouse is not in the active organization');
    }

    const [updated] = await this.db
      .update(warehouses)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.address !== undefined ? { address: dto.address } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(warehouses.id, id))
      .returning();
    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'warehouse.updated',
      entityType: 'warehouse',
      entityId: id,
      summary: 'Warehouse updated',
    });
    return updated;
  }

  async listLocations(organizationId: string, warehouseId: string) {
    await this.requireWarehouse(organizationId, warehouseId);
    return this.db
      .select()
      .from(locations)
      .where(
        and(eq(locations.organizationId, organizationId), eq(locations.warehouseId, warehouseId)),
      );
  }

  async createLocation(
    organizationId: string,
    warehouseId: string,
    dto: CreateLocationDto,
    actor: RequestUser,
  ) {
    await this.requireWarehouse(organizationId, warehouseId);
    try {
      const [created] = await this.db
        .insert(locations)
        .values({
          organizationId,
          warehouseId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name.trim(),
        })
        .returning();
      await this.audit.record({
        organizationId,
        actorId: actor.userId,
        action: 'location.created',
        entityType: 'location',
        entityId: created.id,
        summary: `Created location ${created.code}`,
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Location code already in use in this warehouse');
      }
      throw error;
    }
  }

  async updateLocation(
    organizationId: string,
    id: string,
    dto: UpdateLocationDto,
    actor: RequestUser,
  ) {
    const [existing] = await this.db.select().from(locations).where(eq(locations.id, id)).limit(1);
    if (!existing) throw new NotFoundException('Location not found');
    if (existing.organizationId !== organizationId) {
      throw new ForbiddenException('Location is not in the active organization');
    }

    const [updated] = await this.db
      .update(locations)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(locations.id, id))
      .returning();
    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'location.updated',
      entityType: 'location',
      entityId: id,
      summary: 'Location updated',
    });
    return updated;
  }

  private async requireWarehouse(organizationId: string, warehouseId: string) {
    const [warehouse] = await this.db
      .select()
      .from(warehouses)
      .where(and(eq(warehouses.id, warehouseId), eq(warehouses.organizationId, organizationId)))
      .limit(1);
    if (!warehouse) throw new NotFoundException('Warehouse not found');
    if (warehouse.status !== 'active') {
      throw new ForbiddenException('Warehouse is inactive');
    }
    return warehouse;
  }
}
