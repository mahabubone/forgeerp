import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  bomComponents,
  boms,
  materialIssueLines,
  materialIssues,
  productionOutputs,
  products,
  stockBalances,
  warehouses,
  workOrderRequirements,
  workOrders,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { StockService } from '../inventory/stock.service';
import { availableQuantity, addQuantities, subtractQuantities } from '../inventory/inventory-math';
import { nextDocumentNumber } from '../procurement/numbering';
import { insertNotificationTx } from '../reporting/notifications.service';
import {
  remainingOutput,
  requiredComponentQuantity,
  totalMaterialCost,
} from './manufacturing-math';
import { CancelWorkOrderDto, CreateWorkOrderDto, ReleaseWorkOrderDto } from './dto';

export interface WorkOrderFilters {
  status?: string;
  productId?: string;
}

function isPositive(value: string): boolean {
  return !value.startsWith('-') && value !== '0.000000';
}

@Injectable()
export class WorkOrdersService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(StockService) _stock: StockService,
  ) {}

  create(organizationId: string, dto: CreateWorkOrderDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [product] = await tx
        .select()
        .from(products)
        .where(and(eq(products.id, dto.productId), eq(products.organizationId, organizationId)))
        .limit(1);
      if (!product || product.status !== 'active') {
        throw new BadRequestException('Product does not exist or is inactive');
      }
      const [bom] = await tx
        .select()
        .from(boms)
        .where(
          and(
            eq(boms.id, dto.bomId),
            eq(boms.organizationId, organizationId),
            eq(boms.status, 'ACTIVE'),
          ),
        )
        .limit(1);
      if (!bom) throw new BadRequestException('Active BOM revision not found');
      if (bom.productId !== dto.productId) {
        throw new BadRequestException('BOM does not belong to the selected product');
      }
      for (const warehouseId of [dto.sourceWarehouseId, dto.outputWarehouseId]) {
        const [warehouse] = await tx
          .select()
          .from(warehouses)
          .where(
            and(eq(warehouses.id, warehouseId), eq(warehouses.organizationId, organizationId)),
          )
          .limit(1);
        if (!warehouse || warehouse.status !== 'active') {
          throw new BadRequestException('Warehouse does not exist or is inactive');
        }
      }
      if (addQuantities(dto.plannedQuantity, '0') === '0.000000') {
        throw new BadRequestException('Planned quantity must be positive');
      }

      const number = await nextDocumentNumber(tx, organizationId, 'work_order', 'WO');
      const [workOrder] = await tx
        .insert(workOrders)
        .values({
          organizationId,
          number,
          productId: dto.productId,
          bomId: dto.bomId,
          plannedQuantity: dto.plannedQuantity,
          sourceWarehouseId: dto.sourceWarehouseId,
          outputWarehouseId: dto.outputWarehouseId,
          plannedStartDate: dto.plannedStartDate ? new Date(dto.plannedStartDate) : null,
          dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
          notes: dto.notes?.trim() ?? null,
        })
        .returning();

      const components = await tx
        .select()
        .from(bomComponents)
        .where(eq(bomComponents.bomId, bom.id));
      for (const component of components) {
        await tx.insert(workOrderRequirements).values({
          workOrderId: workOrder.id,
          bomComponentId: component.id,
          componentProductId: component.componentProductId,
          unitId: component.unitId,
          quantity: requiredComponentQuantity(
            component.quantity,
            dto.plannedQuantity,
            component.scrapPercent,
          ),
        });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'work_order.created',
        entityType: 'work_order',
        entityId: workOrder.id,
        summary: `Created work order ${workOrder.number}`,
      });
      return workOrder;
    });
  }

  list(organizationId: string, filters: WorkOrderFilters = {}) {
    const conditions = [eq(workOrders.organizationId, organizationId)];
    if (filters.status) conditions.push(eq(workOrders.status, filters.status));
    if (filters.productId) conditions.push(eq(workOrders.productId, filters.productId));
    return this.db.select().from(workOrders).where(and(...conditions));
  }

  async get(organizationId: string, id: string) {
    const [workOrder] = await this.db
      .select()
      .from(workOrders)
      .where(and(eq(workOrders.id, id), eq(workOrders.organizationId, organizationId)))
      .limit(1);
    if (!workOrder) throw new NotFoundException('Work order not found');

    const requirements = await this.db
      .select()
      .from(workOrderRequirements)
      .where(eq(workOrderRequirements.workOrderId, id));
    const balances = await this.db
      .select()
      .from(stockBalances)
      .where(
        and(
          eq(stockBalances.organizationId, organizationId),
          eq(stockBalances.warehouseId, workOrder.sourceWarehouseId),
        ),
      );
    const balanceByProduct = new Map(balances.map((balance) => [balance.productId, balance]));

    const outputs = await this.db
      .select()
      .from(productionOutputs)
      .where(eq(productionOutputs.workOrderId, id));
    const completedQuantity = outputs.reduce(
      (sum, output) => addQuantities(sum, output.quantity),
      '0',
    );

    return {
      ...workOrder,
      requirements: requirements.map((requirement) => {
        const balance = balanceByProduct.get(requirement.componentProductId);
        const available = balance
          ? availableQuantity(balance.onHand, balance.reserved)
          : '0.000000';
        const shortageValue = subtractQuantities(requirement.quantity, available);
        return {
          ...requirement,
          available,
          shortage: isPositive(shortageValue) ? shortageValue : '0.000000',
        };
      }),
      outputs,
      completedQuantity,
      remainingOutput: remainingOutput(workOrder.plannedQuantity, completedQuantity),
    };
  }

  async release(
    organizationId: string,
    id: string,
    dto: ReleaseWorkOrderDto,
    actor: RequestUser,
  ) {
    return this.db.transaction(async (tx) => {
      const [workOrder] = await tx
        .select()
        .from(workOrders)
        .where(and(eq(workOrders.id, id), eq(workOrders.organizationId, organizationId)))
        .for('update');
      if (!workOrder) throw new NotFoundException('Work order not found');
      if (workOrder.status !== 'DRAFT') {
        throw new BadRequestException('Only a draft work order can be released');
      }
      const [bom] = await tx
        .select()
        .from(boms)
        .where(and(eq(boms.id, workOrder.bomId), eq(boms.status, 'ACTIVE')))
        .limit(1);
      if (!bom) throw new BadRequestException('The BOM revision is no longer active');

      const requirements = await tx
        .select()
        .from(workOrderRequirements)
        .where(eq(workOrderRequirements.workOrderId, id));
      const balances = await tx
        .select()
        .from(stockBalances)
        .where(
          and(
            eq(stockBalances.organizationId, organizationId),
            eq(stockBalances.warehouseId, workOrder.sourceWarehouseId),
          ),
        );
      const balanceByProduct = new Map(balances.map((balance) => [balance.productId, balance]));
      const hasShortage = requirements.some((requirement) => {
        const balance = balanceByProduct.get(requirement.componentProductId);
        const available = balance
          ? availableQuantity(balance.onHand, balance.reserved)
          : '0.000000';
        return isPositive(subtractQuantities(requirement.quantity, available));
      });

      if (hasShortage && !(dto.acknowledgeShortages ?? false)) {
        throw new BadRequestException('Material shortages must be acknowledged before release');
      }
      const [released] = await tx
        .update(workOrders)
        .set({
          status: 'RELEASED',
          releasedAt: new Date(),
          shortagesAcknowledged: hasShortage,
          updatedAt: new Date(),
        })
        .where(eq(workOrders.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'work_order.released',
        entityType: 'work_order',
        entityId: id,
        summary: `Released work order ${workOrder.number}`,
      });
      if (hasShortage && actor.userId) {
        await insertNotificationTx(tx, organizationId, actor.userId, {
          type: 'material_shortage',
          title: 'Material shortage',
          message: `${workOrder.number} has material shortages`,
          entityType: 'work_order',
          entityId: id,
        });
      }
      return released;
    });
  }

  start(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['RELEASED'], 'IN_PROGRESS', actor, {
      startedAt: new Date(),
    });
  }

  hold(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['IN_PROGRESS'], 'ON_HOLD', actor, {});
  }

  resume(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['ON_HOLD'], 'IN_PROGRESS', actor, {});
  }

  close(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [workOrder] = await tx
        .select()
        .from(workOrders)
        .where(and(eq(workOrders.id, id), eq(workOrders.organizationId, organizationId)))
        .for('update');
      if (!workOrder) throw new NotFoundException('Work order not found');
      if (workOrder.status !== 'COMPLETED') {
        throw new BadRequestException('Only a completed work order can be closed');
      }
      const outputs = await tx
        .select()
        .from(productionOutputs)
        .where(eq(productionOutputs.workOrderId, id));
      const completed = outputs.reduce(
        (sum, output) => addQuantities(sum, output.quantity),
        '0',
      );
      if (remainingOutput(workOrder.plannedQuantity, completed) !== '0.000000') {
        throw new BadRequestException('Work order still has remaining output');
      }
      const [closed] = await tx
        .update(workOrders)
        .set({ status: 'CLOSED', closedAt: new Date(), updatedAt: new Date() })
        .where(eq(workOrders.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'work_order.closed',
        entityType: 'work_order',
        entityId: id,
        summary: `Closed work order ${workOrder.number}`,
      });
      return closed;
    });
  }

  async cancel(
    organizationId: string,
    id: string,
    dto: CancelWorkOrderDto,
    actor: RequestUser,
  ) {
    return this.transition(
      organizationId,
      id,
      ['DRAFT', 'RELEASED'],
      'CANCELLED',
      actor,
      { cancelReason: dto.reason },
    );
  }

  async cost(organizationId: string, id: string) {
    const [workOrder] = await this.db
      .select()
      .from(workOrders)
      .where(and(eq(workOrders.id, id), eq(workOrders.organizationId, organizationId)))
      .limit(1);
    if (!workOrder) throw new NotFoundException('Work order not found');
    const rows = await this.db
      .select({
        quantity: materialIssueLines.quantity,
        unitCost: materialIssueLines.unitCost,
      })
      .from(materialIssueLines)
      .innerJoin(materialIssues, eq(materialIssueLines.issueId, materialIssues.id))
      .where(eq(materialIssues.workOrderId, id));
    return {
      workOrderId: id,
      materialCost: totalMaterialCost(
        rows.map((row) => ({ quantity: row.quantity, unitCost: row.unitCost ?? '0' })),
      ),
    };
  }

  private async transition(
    organizationId: string,
    id: string,
    from: string[],
    to: string,
    actor: RequestUser,
    extra: Record<string, unknown>,
  ) {
    return this.db.transaction(async (tx) => {
      const [workOrder] = await tx
        .select()
        .from(workOrders)
        .where(and(eq(workOrders.id, id), eq(workOrders.organizationId, organizationId)))
        .for('update');
      if (!workOrder) throw new NotFoundException('Work order not found');
      if (!from.includes(workOrder.status)) {
        throw new BadRequestException(`Invalid transition from ${workOrder.status} to ${to}`);
      }
      const [updated] = await tx
        .update(workOrders)
        .set({ status: to, ...extra, updatedAt: new Date() })
        .where(eq(workOrders.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: `work_order.${to.toLowerCase()}`,
        entityType: 'work_order',
        entityId: id,
        summary: `Work order ${workOrder.number} moved to ${to}`,
      });
      return updated;
    });
  }
}
