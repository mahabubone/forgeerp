import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { auditLogs, bomComponents, boms, products, units } from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { addQuantities, subtractQuantities } from '../inventory/inventory-math';
import { AuditService } from '../access/audit.service';
import { CreateBomDto, UpdateBomDto, BomComponentDto } from './dto';

@Injectable()
export class BomsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  list(organizationId: string, filters: { productId?: string; status?: string } = {}) {
    const conditions = [eq(boms.organizationId, organizationId)];
    if (filters.productId) conditions.push(eq(boms.productId, filters.productId));
    if (filters.status) conditions.push(eq(boms.status, filters.status));
    return this.db.select().from(boms).where(and(...conditions));
  }

  async get(organizationId: string, id: string) {
    const [bom] = await this.db
      .select()
      .from(boms)
      .where(and(eq(boms.id, id), eq(boms.organizationId, organizationId)))
      .limit(1);
    if (!bom) throw new NotFoundException('BOM not found');
    const components = await this.db
      .select()
      .from(bomComponents)
      .where(eq(bomComponents.bomId, id));
    return { ...bom, components };
  }

  create(organizationId: string, dto: CreateBomDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      await this.validateComponents(tx, organizationId, dto.productId, dto.components);
      const [countRow] = await tx
        .select({ count: sql<number>`count(*)` })
        .from(boms)
        .where(and(eq(boms.organizationId, organizationId), eq(boms.productId, dto.productId)));
      const revision = `R${Number(countRow.count) + 1}`;
      const [bom] = await tx
        .insert(boms)
        .values({
          organizationId,
          productId: dto.productId,
          revision,
          effectiveDate: dto.effectiveDate ? new Date(dto.effectiveDate) : null,
          notes: dto.notes?.trim() ?? null,
        })
        .returning();
      for (const component of dto.components) {
        await tx.insert(bomComponents).values({
          bomId: bom.id,
          componentProductId: component.componentProductId,
          quantity: component.quantity,
          unitId: component.unitId,
          scrapPercent: component.scrapPercent ?? '0',
          note: component.note?.trim() ?? null,
        });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'bom.created',
        entityType: 'bom',
        entityId: bom.id,
        summary: `Created BOM ${bom.revision}`,
      });
      return bom;
    });
  }

  update(organizationId: string, id: string, dto: UpdateBomDto, _actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [bom] = await tx
        .select()
        .from(boms)
        .where(and(eq(boms.id, id), eq(boms.organizationId, organizationId)))
        .for('update');
      if (!bom) throw new NotFoundException('BOM not found');
      if (bom.status !== 'DRAFT') {
        throw new BadRequestException('Only draft BOMs can be edited');
      }
      if (dto.components) {
        await this.validateComponents(tx, organizationId, bom.productId, dto.components);
        await tx.delete(bomComponents).where(eq(bomComponents.bomId, id));
        for (const component of dto.components) {
          await tx.insert(bomComponents).values({
            bomId: id,
            componentProductId: component.componentProductId,
            quantity: component.quantity,
            unitId: component.unitId,
            scrapPercent: component.scrapPercent ?? '0',
            note: component.note?.trim() ?? null,
          });
        }
      }
      const [updated] = await tx
        .update(boms)
        .set({
          ...(dto.effectiveDate !== undefined
            ? { effectiveDate: new Date(dto.effectiveDate) }
            : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes.trim() } : {}),
          updatedAt: new Date(),
        })
        .where(eq(boms.id, id))
        .returning();
      return updated;
    });
  }

  async activate(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [bom] = await tx
        .select()
        .from(boms)
        .where(and(eq(boms.id, id), eq(boms.organizationId, organizationId)))
        .for('update');
      if (!bom) throw new NotFoundException('BOM not found');
      if (!['DRAFT', 'INACTIVE'].includes(bom.status)) {
        throw new BadRequestException('Only a draft or inactive BOM can be activated');
      }
      const components = await tx.select().from(bomComponents).where(eq(bomComponents.bomId, id));
      if (components.length === 0) throw new BadRequestException('BOM has no components');

      await tx
        .update(boms)
        .set({ status: 'INACTIVE', updatedAt: new Date() })
        .where(
          and(
            eq(boms.organizationId, organizationId),
            eq(boms.productId, bom.productId),
            eq(boms.status, 'ACTIVE'),
          ),
        );
      const [activated] = await tx
        .update(boms)
        .set({ status: 'ACTIVE', activatedAt: new Date(), updatedAt: new Date() })
        .where(eq(boms.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'bom.activated',
        entityType: 'bom',
        entityId: id,
        summary: `Activated BOM ${bom.revision}`,
      });
      return activated;
    });
  }

  async deactivate(organizationId: string, id: string, actor: RequestUser) {
    const [bom] = await this.db
      .select()
      .from(boms)
      .where(and(eq(boms.id, id), eq(boms.organizationId, organizationId)))
      .limit(1);
    if (!bom) throw new NotFoundException('BOM not found');
    if (bom.status !== 'ACTIVE') throw new BadRequestException('BOM is not active');
    const [updated] = await this.db
      .update(boms)
      .set({ status: 'INACTIVE', updatedAt: new Date() })
      .where(eq(boms.id, id))
      .returning();
    await this.db.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'bom.deactivated',
      entityType: 'bom',
      entityId: id,
      summary: 'BOM deactivated',
    });
    return updated;
  }

  private async validateComponents(
    tx: Parameters<Parameters<Database['transaction']>[0]>[0],
    organizationId: string,
    parentProductId: string,
    components: BomComponentDto[],
  ) {
    const [parent] = await tx
      .select()
      .from(products)
      .where(and(eq(products.id, parentProductId), eq(products.organizationId, organizationId)))
      .limit(1);
    if (!parent || parent.status !== 'active') {
      throw new BadRequestException('Finished product does not exist or is inactive');
    }
    for (const component of components) {
      if (component.componentProductId === parentProductId) {
        throw new BadRequestException('A BOM cannot reference its own product');
      }
      const [product] = await tx
        .select()
        .from(products)
        .where(
          and(
            eq(products.id, component.componentProductId),
            eq(products.organizationId, organizationId),
          ),
        )
        .limit(1);
      if (!product || product.status !== 'active') {
        throw new BadRequestException('Component product does not exist or is inactive');
      }
      const [unit] = await tx
        .select()
        .from(units)
        .where(and(eq(units.id, component.unitId), eq(units.organizationId, organizationId)))
        .limit(1);
      if (!unit || unit.status !== 'active') {
        throw new BadRequestException('Component unit does not exist or is inactive');
      }
      if (addQuantities(component.quantity, '0') === '0.000000') {
        throw new BadRequestException('Component quantity must be positive');
      }
      const scrap = component.scrapPercent ?? '0';
      if (subtractQuantities('100', scrap).startsWith('-')) {
        throw new BadRequestException('Scrap percentage cannot exceed 100');
      }
    }
  }
}
