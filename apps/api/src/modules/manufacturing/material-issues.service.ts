import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  materialIssueLines,
  materialIssues,
  warehouses,
  workOrderRequirements,
  workOrders,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { StockService } from '../inventory/stock.service';
import { addQuantities, subtractQuantities } from '../inventory/inventory-math';
import { nextDocumentNumber } from '../procurement/numbering';
import { canConsume } from './manufacturing-math';
import { ConsumptionDto, CreateMaterialIssueDto } from './dto';

@Injectable()
export class MaterialIssuesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(StockService) private readonly stock: StockService,
  ) {}

  list(organizationId: string, workOrderId?: string) {
    const conditions = [eq(materialIssues.organizationId, organizationId)];
    if (workOrderId) conditions.push(eq(materialIssues.workOrderId, workOrderId));
    return this.db.select().from(materialIssues).where(and(...conditions));
  }

  async get(organizationId: string, id: string) {
    const [issue] = await this.db
      .select()
      .from(materialIssues)
      .where(and(eq(materialIssues.id, id), eq(materialIssues.organizationId, organizationId)))
      .limit(1);
    if (!issue) throw new NotFoundException('Material issue not found');
    const lines = await this.db
      .select()
      .from(materialIssueLines)
      .where(eq(materialIssueLines.issueId, id));
    return { ...issue, lines };
  }

  issue(
    organizationId: string,
    workOrderId: string,
    dto: CreateMaterialIssueDto,
    actor: RequestUser,
  ) {
    return this.db.transaction(async (tx) => {
      const [workOrder] = await tx
        .select()
        .from(workOrders)
        .where(and(eq(workOrders.id, workOrderId), eq(workOrders.organizationId, organizationId)))
        .for('update');
      if (!workOrder) throw new NotFoundException('Work order not found');
      if (!['RELEASED', 'IN_PROGRESS', 'PARTIALLY_COMPLETED'].includes(workOrder.status)) {
        throw new BadRequestException('Work order is not open for material issue');
      }
      const [warehouse] = await tx
        .select()
        .from(warehouses)
        .where(
          and(eq(warehouses.id, dto.warehouseId), eq(warehouses.organizationId, organizationId)),
        )
        .limit(1);
      if (!warehouse || warehouse.status !== 'active') {
        throw new BadRequestException('Warehouse does not exist or is inactive');
      }

      const number = await nextDocumentNumber(tx, organizationId, 'material_issue', 'MI');
      const [issue] = await tx
        .insert(materialIssues)
        .values({
          organizationId,
          number,
          workOrderId,
          warehouseId: dto.warehouseId,
          issueDate: new Date(dto.issueDate),
          reference: dto.reference?.trim() ?? null,
        })
        .returning();

      for (const line of dto.lines) {
        const [requirement] = await tx
          .select()
          .from(workOrderRequirements)
          .where(
            and(
              eq(workOrderRequirements.id, line.requirementId),
              eq(workOrderRequirements.workOrderId, workOrderId),
            ),
          )
          .limit(1);
        if (!requirement) throw new BadRequestException('Requirement does not belong to this work order');
        if (addQuantities(line.quantity, '0') === '0.000000') {
          throw new BadRequestException('Issue quantity must be positive');
        }

        const movement = await this.stock.applyOutboundTx(tx, {
          organizationId,
          productId: requirement.componentProductId,
          warehouseId: dto.warehouseId,
          quantity: line.quantity,
          movementType: 'production_issue',
          movementDate: new Date(dto.issueDate),
          sourceType: 'material_issue',
          sourceReference: number,
          actorId: actor.userId,
        });
        await tx.insert(materialIssueLines).values({
          issueId: issue.id,
          requirementId: requirement.id,
          productId: requirement.componentProductId,
          quantity: line.quantity,
          unitCost: movement.unitCost,
        });
        await tx
          .update(workOrderRequirements)
          .set({
            issuedQuantity: addQuantities(requirement.issuedQuantity, line.quantity),
          })
          .where(eq(workOrderRequirements.id, requirement.id));
      }

      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'material_issue.posted',
        entityType: 'material_issue',
        entityId: issue.id,
        summary: `Issued materials to ${workOrder.number}`,
      });
      return issue;
    });
  }

  recordConsumption(
    organizationId: string,
    workOrderId: string,
    dto: ConsumptionDto,
    actor: RequestUser,
  ) {
    return this.db.transaction(async (tx) => {
      const [workOrder] = await tx
        .select()
        .from(workOrders)
        .where(and(eq(workOrders.id, workOrderId), eq(workOrders.organizationId, organizationId)))
        .for('update');
      if (!workOrder) throw new NotFoundException('Work order not found');
      if (!['IN_PROGRESS', 'PARTIALLY_COMPLETED', 'RELEASED'].includes(workOrder.status)) {
        throw new BadRequestException('Work order is not open for consumption');
      }

      const [requirement] = await tx
        .select()
        .from(workOrderRequirements)
        .where(
          and(
            eq(workOrderRequirements.id, dto.requirementId),
            eq(workOrderRequirements.workOrderId, workOrderId),
          ),
        )
        .for('update');
      if (!requirement) throw new BadRequestException('Requirement does not belong to this work order');

      const scrap = dto.scrapQuantity ?? '0';
      if (dto.scrapQuantity && !scrapReason(dto)) {
        throw new BadRequestException('A scrap reason is required when scrap is recorded');
      }
      const additional = addQuantities(dto.consumedQuantity, scrap);
      const remainingIssued = subtractQuantities(requirement.issuedQuantity, addQuantities(requirement.consumedQuantity, requirement.scrapQuantity));
      if (!canConsume(requirement.issuedQuantity, addQuantities(requirement.consumedQuantity, requirement.scrapQuantity), additional)) {
        throw new BadRequestException('Consumption and scrap cannot exceed the issued quantity');
      }
      if (remainingIssued.startsWith('-')) {
        throw new BadRequestException('Consumption and scrap cannot exceed the issued quantity');
      }
      const nextScrap = addQuantities(requirement.scrapQuantity, scrap);
      const nextConsumed = addQuantities(requirement.consumedQuantity, dto.consumedQuantity);
      if (subtractQuantities(nextScrap, nextConsumed).startsWith('-') === false && nextScrap !== '0.000000') {
        throw new BadRequestException('Scrap quantity cannot exceed consumed quantity');
      }

      const [updated] = await tx
        .update(workOrderRequirements)
        .set({
          consumedQuantity: nextConsumed,
          scrapQuantity: nextScrap,
          scrapReason: dto.scrapReason?.trim() ?? requirement.scrapReason,
        })
        .where(eq(workOrderRequirements.id, requirement.id))
        .returning();

      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'material_consumption.recorded',
        entityType: 'work_order_requirement',
        entityId: requirement.id,
        summary: `Recorded consumption and scrap for ${workOrder.number}`,
      });
      return updated;
    });
  }
}

function scrapReason(dto: ConsumptionDto): boolean {
  return typeof dto.scrapReason === 'string' && dto.scrapReason.trim().length > 0;
}