import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  goodsReceiptLines,
  goodsReceipts,
  products,
  purchaseOrderLines,
  purchaseOrders,
  stockBalances,
  stockMovements,
  warehouses,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import {
  addQuantities,
  availableQuantity,
  canReserve,
  isNonNegativeDecimal,
  subtractQuantities,
  weightedAverageCost,
} from './inventory-math';
import { insertNotificationTx } from '../reporting/notifications.service';
import { OpeningBalanceDto } from './dto';

export interface StockFilters {
  productId?: string;
  warehouseId?: string;
}

export interface MovementFilters extends StockFilters {
  movementType?: string;
  fromDate?: string;
  toDate?: string;
}

export type StockTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export interface InboundMovementInput {
  organizationId: string;
  productId: string;
  warehouseId: string;
  quantity: string;
  unitCost?: string | null;
  movementType: string;
  movementDate: Date;
  sourceType?: string | null;
  sourceReference?: string | null;
  transferReference?: string | null;
  actorId?: string | null;
}

export interface OutboundMovementInput extends InboundMovementInput {
  movementType: string;
  /** Set when the quantity is covered by an existing reservation for this demand. */
  skipAvailabilityCheck?: boolean;
}

@Injectable()
export class StockService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  private async incomingByProductWarehouse(organizationId: string) {
    const openLines = await this.db
      .select({
        productId: purchaseOrderLines.productId,
        warehouseId: purchaseOrders.warehouseId,
        quantity: purchaseOrderLines.quantity,
      })
      .from(purchaseOrderLines)
      .innerJoin(purchaseOrders, eq(purchaseOrderLines.orderId, purchaseOrders.id))
      .where(
        and(
          eq(purchaseOrders.organizationId, organizationId),
          inArray(purchaseOrders.status, ['APPROVED', 'SENT', 'PARTIALLY_RECEIVED']),
        ),
      );
    const receivedRows = await this.db
      .select({
        productId: goodsReceiptLines.productId,
        warehouseId: goodsReceipts.warehouseId,
        accepted: sql<string>`coalesce(sum(${goodsReceiptLines.acceptedQuantity}), 0)`,
      })
      .from(goodsReceiptLines)
      .innerJoin(goodsReceipts, eq(goodsReceiptLines.receiptId, goodsReceipts.id))
      .where(and(eq(goodsReceipts.organizationId, organizationId), eq(goodsReceipts.status, 'POSTED')))
      .groupBy(goodsReceiptLines.productId, goodsReceipts.warehouseId);

    const result = new Map<string, string>();
    for (const line of openLines) {
      const key = `${line.productId}:${line.warehouseId}`;
      const received = receivedRows.find((row) => row.productId === line.productId && row.warehouseId === line.warehouseId)?.accepted ?? '0';
      const incoming = subtractQuantities(line.quantity, received);
      result.set(key, addQuantities(result.get(key) ?? '0', incoming.startsWith('-') ? '0' : incoming));
    }
    return result;
  }

  async listBalances(organizationId: string, filters: StockFilters = {}) {
    const conditions = [eq(stockBalances.organizationId, organizationId)];
    if (filters.productId) conditions.push(eq(stockBalances.productId, filters.productId));
    if (filters.warehouseId) conditions.push(eq(stockBalances.warehouseId, filters.warehouseId));

    const rows = await this.db.select().from(stockBalances).where(and(...conditions));
    const incoming = await this.incomingByProductWarehouse(organizationId);
    return rows.map((row) => ({
      ...row,
      available: availableQuantity(row.onHand, row.reserved),
      incoming: incoming.get(`${row.productId}:${row.warehouseId}`) ?? '0.000000',
    }));
  }

  async getProductStock(organizationId: string, productId: string) {
    const balances = await this.listBalances(organizationId, { productId });
    const movements = await this.listMovements(organizationId, { productId });
    return { balances, movements: movements.slice(0, 20) };
  }

  async postOpeningBalance(
    organizationId: string,
    dto: OpeningBalanceDto,
    actor: RequestUser,
  ) {
    if (!isNonNegativeDecimal(dto.quantity) || addQuantities(dto.quantity, '0') === '0.000000') {
      throw new BadRequestException('Quantity must be a positive decimal');
    }
    if (dto.unitCost && !isNonNegativeDecimal(dto.unitCost)) {
      throw new BadRequestException('Unit cost must be a non-negative decimal');
    }

    return this.db.transaction(async (tx) => {
      const [product] = await tx
        .select()
        .from(products)
        .where(and(eq(products.id, dto.productId), eq(products.organizationId, organizationId)))
        .limit(1);
      if (!product || product.status !== 'active') {
        throw new BadRequestException('Product does not exist or is inactive');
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

      const movement = await this.applyInboundTx(tx, {
        organizationId,
        productId: dto.productId,
        warehouseId: dto.warehouseId,
        quantity: dto.quantity,
        unitCost: dto.unitCost ?? null,
        movementType: 'opening_balance',
        movementDate: new Date(dto.movementDate),
        sourceType: 'opening_balance',
        sourceReference: dto.reference ?? null,
        actorId: actor.userId,
      });

      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'stock.opening_balance_posted',
        entityType: 'stock_movement',
        entityId: movement.id,
        summary: `Opening balance ${dto.quantity} for ${dto.productId}`,
      });
      return movement;
    });
  }

  async applyInboundTx(tx: StockTransaction, input: InboundMovementInput) {
    const balanceCondition = and(
      eq(stockBalances.organizationId, input.organizationId),
      eq(stockBalances.productId, input.productId),
      eq(stockBalances.warehouseId, input.warehouseId),
    );
    let [balance] = await tx.select().from(stockBalances).where(balanceCondition).for('update');
    if (!balance) {
      await tx
        .insert(stockBalances)
        .values({
          organizationId: input.organizationId,
          productId: input.productId,
          warehouseId: input.warehouseId,
          onHand: '0',
          reserved: '0',
          averageCost: '0',
        })
        .onConflictDoNothing();
      [balance] = await tx.select().from(stockBalances).where(balanceCondition).for('update');
    }
    if (!balance) throw new BadRequestException('Stock balance could not be created');

    const nextOnHand = addQuantities(balance.onHand, input.quantity);
    const nextAverageCost = weightedAverageCost(
      balance.onHand,
      balance.averageCost,
      input.quantity,
      input.unitCost ?? '0',
    );
    await tx
      .update(stockBalances)
      .set({ onHand: nextOnHand, averageCost: nextAverageCost, updatedAt: new Date() })
      .where(eq(stockBalances.id, balance.id));

    const [movement] = await tx
      .insert(stockMovements)
      .values({
        organizationId: input.organizationId,
        productId: input.productId,
        warehouseId: input.warehouseId,
        movementType: input.movementType,
        direction: 'in',
        quantity: input.quantity,
        unitCost: input.unitCost ?? null,
        balanceAfter: nextOnHand,
        movementDate: input.movementDate,
        sourceType: input.sourceType ?? null,
        sourceReference: input.sourceReference ?? null,
        transferReference: input.transferReference ?? null,
        actorId: input.actorId ?? null,
      })
      .returning();
    return movement;
  }

  async applyOutboundTx(tx: StockTransaction, input: OutboundMovementInput) {
    const balanceCondition = and(
      eq(stockBalances.organizationId, input.organizationId),
      eq(stockBalances.productId, input.productId),
      eq(stockBalances.warehouseId, input.warehouseId),
    );
    const [balance] = await tx.select().from(stockBalances).where(balanceCondition).for('update');
    if (!balance) throw new BadRequestException('No stock balance exists for this product and warehouse');
    if (!input.skipAvailabilityCheck && !canReserve(balance.onHand, balance.reserved, input.quantity)) {
      throw new BadRequestException('Insufficient available quantity');
    }

    const nextOnHand = subtractQuantities(balance.onHand, input.quantity);
    await tx
      .update(stockBalances)
      .set({ onHand: nextOnHand, updatedAt: new Date() })
      .where(eq(stockBalances.id, balance.id));

    if (input.actorId) {
      const [product] = await tx
        .select({ reorderPoint: products.reorderPoint })
        .from(products)
        .where(eq(products.id, input.productId))
        .limit(1);
      const reorderPoint = product?.reorderPoint;
      const belowReorder =
        reorderPoint !== null &&
        reorderPoint !== undefined &&
        subtractQuantities(reorderPoint, nextOnHand).startsWith('-') === false &&
        nextOnHand !== reorderPoint;
      if (belowReorder) {
        await insertNotificationTx(tx, input.organizationId, input.actorId, {
          type: 'low_stock',
          title: 'Stock below reorder point',
          message: `${input.productId} is below its reorder point`,
          entityType: 'stock_balance',
          entityId: balance.id,
        });
      }
    }

    const [movement] = await tx
      .insert(stockMovements)
      .values({
        organizationId: input.organizationId,
        productId: input.productId,
        warehouseId: input.warehouseId,
        movementType: input.movementType,
        direction: 'out',
        quantity: input.quantity,
        unitCost: input.unitCost ?? balance.averageCost,
        balanceAfter: nextOnHand,
        movementDate: input.movementDate,
        sourceType: input.sourceType ?? null,
        sourceReference: input.sourceReference ?? null,
        transferReference: input.transferReference ?? null,
        actorId: input.actorId ?? null,
      })
      .returning();
    return movement;
  }

  async listMovements(organizationId: string, filters: MovementFilters = {}) {
    const conditions = [eq(stockMovements.organizationId, organizationId)];
    if (filters.productId) conditions.push(eq(stockMovements.productId, filters.productId));
    if (filters.warehouseId) conditions.push(eq(stockMovements.warehouseId, filters.warehouseId));
    if (filters.movementType) {
      conditions.push(eq(stockMovements.movementType, filters.movementType));
    }
    if (filters.fromDate) conditions.push(gte(stockMovements.movementDate, new Date(filters.fromDate)));
    if (filters.toDate) conditions.push(lte(stockMovements.movementDate, new Date(filters.toDate)));

    return this.db
      .select()
      .from(stockMovements)
      .where(and(...conditions))
      .orderBy(stockMovements.movementDate);
  }

  async reconcile(organizationId: string, balanceId: string) {
    const [balance] = await this.db
      .select()
      .from(stockBalances)
      .where(and(eq(stockBalances.id, balanceId), eq(stockBalances.organizationId, organizationId)))
      .limit(1);
    if (!balance) throw new NotFoundException('Stock balance not found');

    const [totals] = await this.db
      .select({
        computed: sql<string>`coalesce(sum(case when ${stockMovements.direction} = 'in' then ${stockMovements.quantity} else -${stockMovements.quantity} end), 0)`,
      })
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.organizationId, organizationId),
          eq(stockMovements.productId, balance.productId),
          eq(stockMovements.warehouseId, balance.warehouseId),
        ),
      );

    return {
      balanceId: balance.id,
      stored: balance.onHand,
      computed: totals.computed,
      difference: subtractQuantities(balance.onHand, totals.computed),
    };
  }
}
