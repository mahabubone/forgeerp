import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, or } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { unitConversions, units } from '../../db/schema';
import { isUniqueViolation } from '../../common/db-errors';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { CreateConversionDto, CreateUnitDto, UpdateUnitDto } from './dto';

@Injectable()
export class UnitsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  list(organizationId: string, status?: string) {
    return this.db
      .select()
      .from(units)
      .where(
        status
          ? and(eq(units.organizationId, organizationId), eq(units.status, status))
          : eq(units.organizationId, organizationId),
      );
  }

  async create(organizationId: string, dto: CreateUnitDto, actor: RequestUser) {
    try {
      const [created] = await this.db
        .insert(units)
        .values({
          organizationId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name.trim(),
          description: dto.description?.trim() ?? null,
        })
        .returning();
      await this.audit.record({
        organizationId,
        actorId: actor.userId,
        action: 'unit.created',
        entityType: 'unit',
        entityId: created.id,
        summary: `Created unit ${created.code}`,
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Unit code already in use');
      throw error;
    }
  }

  async update(organizationId: string, id: string, dto: UpdateUnitDto, actor: RequestUser) {
    const [existing] = await this.unitInOrganization(organizationId, id);
    if (!existing) throw new NotFoundException('Unit not found');

    const [updated] = await this.db
      .update(units)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(units.id, id))
      .returning();

    await this.audit.record({
      organizationId,
      actorId: actor.userId,
      action: 'unit.updated',
      entityType: 'unit',
      entityId: id,
      summary: 'Unit updated',
    });
    return updated;
  }

  async conversions(organizationId: string, unitId: string) {
    await this.requireActiveUnit(organizationId, unitId);
    return this.db
      .select()
      .from(unitConversions)
      .where(
        and(
          eq(unitConversions.organizationId, organizationId),
          or(
            eq(unitConversions.fromUnitId, unitId),
            eq(unitConversions.toUnitId, unitId),
          ),
        ),
      );
  }

  async createConversion(organizationId: string, dto: CreateConversionDto, actor: RequestUser) {
    if (dto.fromUnitId === dto.toUnitId) {
      throw new BadRequestException('Source and target units must differ');
    }
    await this.requireActiveUnit(organizationId, dto.fromUnitId);
    await this.requireActiveUnit(organizationId, dto.toUnitId);

    try {
      const [created] = await this.db
        .insert(unitConversions)
        .values({
          organizationId,
          fromUnitId: dto.fromUnitId,
          toUnitId: dto.toUnitId,
          factor: dto.factor,
        })
        .returning();
      await this.audit.record({
        organizationId,
        actorId: actor.userId,
        action: 'unit_conversion.created',
        entityType: 'unit_conversion',
        entityId: created.id,
        summary: `Created conversion with factor ${created.factor}`,
      });
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('A conversion for this unit pair already exists');
      }
      throw error;
    }
  }

  async deleteConversion(organizationId: string, id: string) {
    const [existing] = await this.db
      .select({ id: unitConversions.id })
      .from(unitConversions)
      .where(and(eq(unitConversions.id, id), eq(unitConversions.organizationId, organizationId)))
      .limit(1);
    if (!existing) throw new NotFoundException('Conversion not found');
    await this.db.delete(unitConversions).where(eq(unitConversions.id, id));
    return { ok: true as const };
  }

  async requireActiveUnit(organizationId: string, unitId: string) {
    const [unit] = await this.unitInOrganization(organizationId, unitId);
    if (!unit || unit.status !== 'active') {
      throw new BadRequestException('Unit does not exist or is inactive in this organization');
    }
    return unit;
  }

  private unitInOrganization(organizationId: string, id: string) {
    return this.db
      .select()
      .from(units)
      .where(and(eq(units.id, id), eq(units.organizationId, organizationId)))
      .limit(1);
  }
}
