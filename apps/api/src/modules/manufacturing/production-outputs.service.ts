import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  materialIssueLines,
  materialIssues,
  productionOutputs,
  warehouses,
  workOrders,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { StockService } from '../inventory/stock.service';
import { addQuantities, divideDecimal } from '../inventory/inventory-math';
import { canRecordOutput, remainingOutput, totalMaterialCost } from './manufacturing-math';
import { CreateOutputDto } from './dto';

@Injectable()
export class ProductionOutputsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(StockService) private readonly stock: StockService,
  ) {}

  list(organizationId: string, workOrderId?: string) {
    const conditions = [eq(productionOutputs.organizationId, organizationId)];
    if (workOrderId) conditions.push(eq(productionOutputs.workOrderId, workOrderId));
    return this.db.select().from(productionOutputs).where(and(...conditions));
  }

  record(
    organizationId: string,
    workOrderId: string,
    dto: CreateOutputDto,
    actor: RequestUser,
  ) {
    return this.db.transaction(async (tx) => {
      const [workOrder] = await tx
        .select()
        .from(workOrders)
        .where(and(eq(workOrders.id, workOrderId), eq(workOrders.organizationId, organizationId)))
        .for('update');
      if (!workOrder) throw new NotFoundException('Work order not found');
      if (!['IN_PROGRESS', 'PARTIALLY_COMPLETED'].includes(workOrder.status)) {
        throw new BadRequestException('Work order is not open for output');
      }
      if (addQuantities(dto.quantity, '0') === '0.000000') {
        throw new BadRequestException('Output quantity must be positive');
      }
      const [warehouse] = await tx
        .select()
        .from(warehouses)
        .where(
          and(
            eq(warehouses.id, workOrder.outputWarehouseId),
            eq(warehouses.organizationId, organizationId),
          ),
        )
        .limit(1);
      if (!warehouse || warehouse.status !== 'active') {
        throw new BadRequestException('Output warehouse does not exist or is inactive');
      }

      const outputs = await tx
        .select()
        .from(productionOutputs)
        .where(eq(productionOutputs.workOrderId, workOrderId));
      const completed = outputs.reduce(
        (sum, output) => addQuantities(sum, output.quantity),
        '0',
      );
      if (!canRecordOutput(workOrder.plannedQuantity, completed, dto.quantity)) {
        throw new BadRequestException('Output cannot exceed the planned quantity');
      }

      const [output] = await tx
        .insert(productionOutputs)
        .values({
          organizationId,
          workOrderId,
          quantity: dto.quantity,
          outputWarehouseId: workOrder.outputWarehouseId,
          outputDate: new Date(dto.outputDate),
          reference: dto.reference?.trim() ?? null,
        })
        .returning();

      // Capitalize issued material cost into the finished good at planned-unit cost.
      const issuedLines = await tx
        .select({ quantity: materialIssueLines.quantity, unitCost: materialIssueLines.unitCost })
        .from(materialIssueLines)
        .innerJoin(materialIssues, eq(materialIssueLines.issueId, materialIssues.id))
        .where(eq(materialIssues.workOrderId, workOrderId));
      const materialCost = totalMaterialCost(
        issuedLines.map((line) => ({ quantity: line.quantity, unitCost: line.unitCost ?? '0' })),
      );
      const unitCost = divideDecimal(materialCost, workOrder.plannedQuantity);

      const movement = await this.stock.applyInboundTx(tx, {
        organizationId,
        productId: workOrder.productId,
        warehouseId: workOrder.outputWarehouseId,
        quantity: dto.quantity,
        unitCost,
        movementType: 'production_receipt',
        movementDate: new Date(dto.outputDate),
        sourceType: 'production_output',
        sourceReference: workOrder.number,
        actorId: actor.userId,
      });

      const nextCompleted = addQuantities(completed, dto.quantity);
      const status =
        remainingOutput(workOrder.plannedQuantity, nextCompleted) === '0.000000'
          ? 'COMPLETED'
          : 'PARTIALLY_COMPLETED';
      await tx
        .update(workOrders)
        .set({
          status,
          completedAt: status === 'COMPLETED' ? new Date() : null,
          updatedAt: new Date(),
        })
        .where(eq(workOrders.id, workOrderId));

      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'production_output.posted',
        entityType: 'production_output',
        entityId: output.id,
        summary: `Recorded output ${dto.quantity} for ${workOrder.number}`,
      });
      return { ...output, movementId: movement.id };
    });
  }

  async cost(organizationId: string, workOrderId: string) {
    const [workOrder] = await this.db
      .select()
      .from(workOrders)
      .where(and(eq(workOrders.id, workOrderId), eq(workOrders.organizationId, organizationId)))
      .limit(1);
    if (!workOrder) throw new NotFoundException('Work order not found');
    const rows = await this.db
      .select({
        quantity: materialIssueLines.quantity,
        unitCost: materialIssueLines.unitCost,
      })
      .from(materialIssueLines)
      .innerJoin(materialIssues, eq(materialIssueLines.issueId, materialIssues.id))
      .where(eq(materialIssues.workOrderId, workOrderId));
    return {
      workOrderId,
      materialCost: totalMaterialCost(
        rows.map((row) => ({ quantity: row.quantity, unitCost: row.unitCost ?? '0' })),
      ),
    };
  }
}