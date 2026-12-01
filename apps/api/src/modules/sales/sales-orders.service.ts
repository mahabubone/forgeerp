import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  customers,
  deliveries,
  products,
  reservations,
  salesOrderLines,
  salesOrders,
  stockBalances,
  units,
  warehouses,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { StockService } from '../inventory/stock.service';
import { addQuantities, canReserve, subtractQuantities } from '../inventory/inventory-math';
import { nextDocumentNumber } from '../procurement/numbering';
import { insertNotificationTx } from '../reporting/notifications.service';
import { deliveredRemaining, salesLineTotal } from './sales-math';
import { resolveBaseAmount } from '../finance/currency';
import { CancelSalesOrderDto, CreateSalesOrderDto, RejectDto } from './dto';

export interface SalesOrderFilters {
  status?: string;
  customerId?: string;
}

@Injectable()
export class SalesOrdersService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(StockService) _stock: StockService,
  ) {}

  create(organizationId: string, dto: CreateSalesOrderDto, actor: RequestUser) {
    return this.db.transaction((tx) => this.createInTx(tx, organizationId, dto, actor));
  }

  async createInTx(
    tx: Parameters<Parameters<Database['transaction']>[0]>[0],
    organizationId: string,
    dto: CreateSalesOrderDto,
    actor: RequestUser,
  ) {
    const [customer] = await tx
      .select()
      .from(customers)
      .where(and(eq(customers.id, dto.customerId), eq(customers.organizationId, organizationId)))
      .limit(1);
    if (!customer || customer.status !== 'active') {
      throw new BadRequestException('Customer does not exist or is inactive');
    }
    const [warehouse] = await tx
      .select()
      .from(warehouses)
      .where(and(eq(warehouses.id, dto.warehouseId), eq(warehouses.organizationId, organizationId)))
      .limit(1);
    if (!warehouse || warehouse.status !== 'active') {
      throw new BadRequestException('Warehouse does not exist or is inactive');
    }
    for (const line of dto.lines) {
      const [product] = await tx
        .select()
        .from(products)
        .where(and(eq(products.id, line.productId), eq(products.organizationId, organizationId)))
        .limit(1);
      if (!product || product.status !== 'active') {
        throw new BadRequestException('Product does not exist or is inactive');
      }
      const [unit] = await tx
        .select()
        .from(units)
        .where(and(eq(units.id, line.unitId), eq(units.organizationId, organizationId)))
        .limit(1);
      if (!unit || unit.status !== 'active') {
        throw new BadRequestException('Unit does not exist or is inactive');
      }
    }

    const number = await nextDocumentNumber(tx, organizationId, 'sales_order', 'SO');
    const lineTotals = dto.lines.map((line) => salesLineTotal(line.quantity, line.unitPrice));
    const total = lineTotals.reduce((acc, value) => addQuantities(acc, value), '0');
    const { currency, baseAmount } = await resolveBaseAmount(tx, organizationId, total, dto.currency);
    const [order] = await tx
      .insert(salesOrders)
      .values({
        organizationId,
          branchId: actor.branchId,
        number,
        customerId: dto.customerId,
        warehouseId: dto.warehouseId,
        quotationId: dto.quotationId ?? null,
        orderDate: new Date(dto.orderDate),
        requestedDate: dto.requestedDate ? new Date(dto.requestedDate) : null,
        deliveryAddress: dto.deliveryAddress ?? {},
        currency,
        baseTotal: baseAmount,
        notes: dto.notes?.trim() ?? null,
      })
      .returning();
    for (const line of dto.lines) {
      await tx.insert(salesOrderLines).values({
        orderId: order.id,
        productId: line.productId,
        quantity: line.quantity,
        unitId: line.unitId,
        unitPrice: line.unitPrice,
        lineTotal: salesLineTotal(line.quantity, line.unitPrice),
      });
    }
    await tx.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'sales_order.created',
      entityType: 'sales_order',
      entityId: order.id,
      summary: `Created sales order ${order.number}`,
    });
    return order;
  }

  list(organizationId: string, filters: SalesOrderFilters = {}, scopeBranchId: string | null = null) {
    const conditions = [eq(salesOrders.organizationId, organizationId)];
    if (filters.status) conditions.push(eq(salesOrders.status, filters.status));
    if (filters.customerId) conditions.push(eq(salesOrders.customerId, filters.customerId));
    if (scopeBranchId) conditions.push(eq(salesOrders.branchId, scopeBranchId));
    return this.db.select().from(salesOrders).where(and(...conditions));
  }

  async get(organizationId: string, id: string) {
    const [order] = await this.db
      .select()
      .from(salesOrders)
      .where(and(eq(salesOrders.id, id), eq(salesOrders.organizationId, organizationId)))
      .limit(1);
    if (!order) throw new NotFoundException('Sales order not found');
    const lines = await this.db
      .select()
      .from(salesOrderLines)
      .where(eq(salesOrderLines.orderId, id));
    const orderDeliveries = await this.db
      .select()
      .from(deliveries)
      .where(eq(deliveries.salesOrderId, id));
    const orderReservations = await this.db
      .select()
      .from(reservations)
      .where(
        and(
          eq(reservations.organizationId, organizationId),
          eq(reservations.sourceReference, order.number),
          eq(reservations.status, 'active'),
        ),
      );
    return {
      ...order,
      lines: lines.map((line) => ({
        ...line,
        remainingQuantity: deliveredRemaining(line.quantity, line.deliveredQuantity),
      })),
      deliveries: orderDeliveries,
      reservations: orderReservations,
    };
  }

  submit(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['DRAFT'], 'SUBMITTED', actor, {});
  }

  approve(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['SUBMITTED'], 'APPROVED', actor, {});
  }

  reject(organizationId: string, id: string, dto: RejectDto, actor: RequestUser) {
    return this.transition(organizationId, id, ['SUBMITTED'], 'REJECTED', actor, {
      notes: dto.reason,
    });
  }

  confirm(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(salesOrders)
        .where(and(eq(salesOrders.id, id), eq(salesOrders.organizationId, organizationId)))
        .for('update');
      if (!order) throw new NotFoundException('Sales order not found');
      if (order.status !== 'APPROVED') {
        throw new BadRequestException('Only an approved order can be confirmed');
      }
      const lines = await tx
        .select()
        .from(salesOrderLines)
        .where(eq(salesOrderLines.orderId, id));
      if (lines.length === 0) throw new BadRequestException('Sales order has no lines');

      for (const line of lines) {
        const [balance] = await tx
          .select()
          .from(stockBalances)
          .where(
            and(
              eq(stockBalances.organizationId, organizationId),
              eq(stockBalances.productId, line.productId),
              eq(stockBalances.warehouseId, order.warehouseId),
            ),
          )
          .for('update');
        if (!balance) {
          throw new BadRequestException('No stock balance exists for an order line');
        }
        if (!canReserve(balance.onHand, balance.reserved, line.quantity)) {
          throw new BadRequestException('Insufficient available quantity');
        }

        await tx.insert(reservations).values({
          organizationId,
          productId: line.productId,
          warehouseId: balance.warehouseId,
          quantity: line.quantity,
          status: 'active',
          sourceType: 'sales_order',
          sourceReference: order.number,
          requestId: `sales_order:${order.id}:${line.id}`,
          actorId: actor.userId,
        });
        await tx
          .update(stockBalances)
          .set({
            reserved: addQuantities(balance.reserved, line.quantity),
            updatedAt: new Date(),
          })
          .where(eq(stockBalances.id, balance.id));
      }

      const [confirmed] = await tx
        .update(salesOrders)
        .set({ status: 'CONFIRMED', confirmedAt: new Date(), updatedAt: new Date() })
        .where(eq(salesOrders.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'sales_order.confirmed',
        entityType: 'sales_order',
        entityId: id,
        summary: `Confirmed sales order ${order.number}`,
      });
      return confirmed;
    });
  }

  async cancel(
    organizationId: string,
    id: string,
    dto: CancelSalesOrderDto,
    actor: RequestUser,
  ) {
    return this.db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(salesOrders)
        .where(and(eq(salesOrders.id, id), eq(salesOrders.organizationId, organizationId)))
        .for('update');
      if (!order) throw new NotFoundException('Sales order not found');
      if (!['DRAFT', 'SUBMITTED', 'APPROVED', 'CONFIRMED'].includes(order.status)) {
        throw new BadRequestException('Order cannot be cancelled in its current status');
      }
      const posted = await tx
        .select({ id: deliveries.id })
        .from(deliveries)
        .where(and(eq(deliveries.salesOrderId, id), eq(deliveries.status, 'POSTED')))
        .limit(1);
      if (posted.length > 0) {
        throw new BadRequestException('Cannot cancel an order with posted deliveries');
      }

      const activeReservations = await tx
        .select()
        .from(reservations)
        .where(
          and(
            eq(reservations.organizationId, organizationId),
            eq(reservations.sourceReference, order.number),
            eq(reservations.status, 'active'),
          ),
        )
        .for('update');
      for (const reservation of activeReservations) {
        const [balance] = await tx
          .select()
          .from(stockBalances)
          .where(
            and(
              eq(stockBalances.organizationId, organizationId),
              eq(stockBalances.productId, reservation.productId),
              eq(stockBalances.warehouseId, reservation.warehouseId),
            ),
          )
          .for('update');
        if (balance) {
          await tx
            .update(stockBalances)
            .set({
              reserved: subtractQuantities(balance.reserved, reservation.quantity),
              updatedAt: new Date(),
            })
            .where(eq(stockBalances.id, balance.id));
        }
        await tx
          .update(reservations)
          .set({
            status: 'released',
            releasedAt: new Date(),
            releaseReason: dto.reason,
            updatedAt: new Date(),
          })
          .where(eq(reservations.id, reservation.id));
      }

      const [cancelled] = await tx
        .update(salesOrders)
        .set({ status: 'CANCELLED', cancelReason: dto.reason, updatedAt: new Date() })
        .where(eq(salesOrders.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'sales_order.cancelled',
        entityType: 'sales_order',
        entityId: id,
        summary: `Cancelled sales order ${order.number}`,
      });
      return cancelled;
    });
  }

  close(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['FULFILLED'], 'CLOSED', actor, {
      closedAt: new Date(),
    });
  }

  async updateFulfillmentStatusTx(
    tx: Parameters<Parameters<Database['transaction']>[0]>[0],
    organizationId: string,
    orderId: string,
  ) {
    const lines = await tx
      .select()
      .from(salesOrderLines)
      .where(eq(salesOrderLines.orderId, orderId));
    const anyDelivered = lines.some((line) => line.deliveredQuantity !== '0.000000');
    const allDelivered = lines.every(
      (line) => deliveredRemaining(line.quantity, line.deliveredQuantity) === '0.000000',
    );
    const status = allDelivered ? 'FULFILLED' : anyDelivered ? 'PARTIALLY_FULFILLED' : 'CONFIRMED';
    await tx
      .update(salesOrders)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(salesOrders.id, orderId), eq(salesOrders.organizationId, organizationId)));
    return status;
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
      const [order] = await tx
        .select()
        .from(salesOrders)
        .where(and(eq(salesOrders.id, id), eq(salesOrders.organizationId, organizationId)))
        .for('update');
      if (!order) throw new NotFoundException('Sales order not found');
      if (!from.includes(order.status)) {
        throw new BadRequestException(`Invalid transition from ${order.status} to ${to}`);
      }
      const [updated] = await tx
        .update(salesOrders)
        .set({ status: to, ...extra, updatedAt: new Date() })
        .where(eq(salesOrders.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: `sales_order.${to.toLowerCase()}`,
        entityType: 'sales_order',
        entityId: id,
        summary: `Sales order ${order.number} moved to ${to}`,
      });
      if (to === 'SUBMITTED') {
        await insertNotificationTx(tx, organizationId, actor.userId, {
          type: 'approval_required',
          title: 'Sales order awaiting approval',
          message: `${order.number} requires approval`,
          entityType: 'sales_order',
          entityId: id,
        });
      }
      return updated;
    });
  }
}