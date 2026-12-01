import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  deliveryLines,
  deliveries,
  reservations,
  salesOrderLines,
  salesOrders,
  stockBalances,
  warehouses,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { StockService } from '../inventory/stock.service';
import { addQuantities, canReserve, subtractQuantities } from '../inventory/inventory-math';
import { nextDocumentNumber } from '../procurement/numbering';
import { canDeliver, deliveredRemaining } from './sales-math';
import { SalesOrdersService } from './sales-orders.service';
import { CreateDeliveryDto } from './dto';

@Injectable()
export class DeliveriesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(StockService) private readonly stock: StockService,
    @Inject(SalesOrdersService) private readonly salesOrders: SalesOrdersService,
  ) {}

  list(organizationId: string, filters: { status?: string; salesOrderId?: string } = {}, scopeBranchId: string | null = null) {
    const conditions = [eq(deliveries.organizationId, organizationId)];
    if (filters.status) conditions.push(eq(deliveries.status, filters.status));
    if (filters.salesOrderId) conditions.push(eq(deliveries.salesOrderId, filters.salesOrderId));
        if (scopeBranchId) conditions.push(eq(deliveries.branchId, scopeBranchId));
return this.db.select().from(deliveries).where(and(...conditions));
  }

  async get(organizationId: string, id: string) {
    const [delivery] = await this.db
      .select()
      .from(deliveries)
      .where(and(eq(deliveries.id, id), eq(deliveries.organizationId, organizationId)))
      .limit(1);
    if (!delivery) throw new NotFoundException('Delivery not found');
    const lines = await this.db
      .select()
      .from(deliveryLines)
      .where(eq(deliveryLines.deliveryId, id));
    return { ...delivery, lines };
  }

  create(organizationId: string, dto: CreateDeliveryDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(salesOrders)
        .where(and(eq(salesOrders.id, dto.salesOrderId), eq(salesOrders.organizationId, organizationId)))
        .limit(1);
      if (!order) throw new NotFoundException('Sales order not found');
      if (!['CONFIRMED', 'PARTIALLY_FULFILLED'].includes(order.status)) {
        throw new BadRequestException('Sales order is not open for delivery');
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
        const [orderLine] = await tx
          .select()
          .from(salesOrderLines)
          .where(and(eq(salesOrderLines.id, line.salesOrderLineId), eq(salesOrderLines.orderId, order.id)))
          .limit(1);
        if (!orderLine) throw new BadRequestException('Order line does not belong to this order');
        const remaining = deliveredRemaining(orderLine.quantity, orderLine.deliveredQuantity);
        if (!canDeliver(orderLine.quantity, orderLine.deliveredQuantity, line.quantity)) {
          throw new BadRequestException('Delivery quantity exceeds the remaining order quantity');
        }
        if (subtractQuantities(remaining, line.quantity).startsWith('-')) {
          throw new BadRequestException('Delivery quantity exceeds the remaining order quantity');
        }
      }

      const number = await nextDocumentNumber(tx, organizationId, 'delivery', 'DN');
      const [delivery] = await tx
        .insert(deliveries)
        .values({
          organizationId,
          branchId: actor.branchId,
          number,
          salesOrderId: order.id,
          warehouseId: dto.warehouseId,
          deliveryDate: new Date(dto.deliveryDate),
        })
        .returning();
      for (const line of dto.lines) {
        const [orderLine] = await tx
          .select()
          .from(salesOrderLines)
          .where(eq(salesOrderLines.id, line.salesOrderLineId))
          .limit(1);
        await tx.insert(deliveryLines).values({
          deliveryId: delivery.id,
          salesOrderLineId: line.salesOrderLineId,
          productId: orderLine.productId,
          quantity: line.quantity,
          unitId: orderLine.unitId,
        });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'delivery.created',
        entityType: 'delivery',
        entityId: delivery.id,
        summary: `Created delivery ${delivery.number}`,
      });
      return delivery;
    });
  }

  post(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [delivery] = await tx
        .select()
        .from(deliveries)
        .where(and(eq(deliveries.id, id), eq(deliveries.organizationId, organizationId)))
        .for('update');
      if (!delivery) throw new NotFoundException('Delivery not found');
      if (delivery.status !== 'DRAFT') {
        throw new BadRequestException('Only a draft delivery can be posted');
      }
      const [order] = await tx
        .select()
        .from(salesOrders)
        .where(eq(salesOrders.id, delivery.salesOrderId))
        .limit(1);
      if (!order || !['CONFIRMED', 'PARTIALLY_FULFILLED'].includes(order.status)) {
        throw new BadRequestException('Sales order is not open for delivery');
      }

      const lines = await tx
        .select()
        .from(deliveryLines)
        .where(eq(deliveryLines.deliveryId, id));
      for (const line of lines) {
        const [orderLine] = await tx
          .select()
          .from(salesOrderLines)
          .where(eq(salesOrderLines.id, line.salesOrderLineId))
          .for('update');
        if (!orderLine) throw new BadRequestException('Order line not found');
        if (!canDeliver(orderLine.quantity, orderLine.deliveredQuantity, line.quantity)) {
          throw new BadRequestException('Delivery quantity exceeds the remaining order quantity');
        }

        const [reservation] = await tx
          .select()
          .from(reservations)
          .where(
            and(
              eq(reservations.organizationId, organizationId),
              eq(reservations.sourceReference, order.number),
              eq(reservations.productId, line.productId),
              eq(reservations.warehouseId, delivery.warehouseId),
              eq(reservations.status, 'active'),
            ),
          )
          .for('update')
          .limit(1);

        const [balance] = await tx
          .select()
          .from(stockBalances)
          .where(
            and(
              eq(stockBalances.organizationId, organizationId),
              eq(stockBalances.productId, line.productId),
              eq(stockBalances.warehouseId, delivery.warehouseId),
            ),
          )
          .for('update');
        const coveredByReservation =
          reservation !== undefined && canReserve(reservation.quantity, '0', line.quantity);
        if (
          !balance ||
          (!coveredByReservation && !canReserve(balance.onHand, balance.reserved, line.quantity))
        ) {
          throw new BadRequestException('Insufficient available quantity');
        }

        await this.stock.applyOutboundTx(tx, {
          organizationId,
          productId: line.productId,
          warehouseId: delivery.warehouseId,
          quantity: line.quantity,
          movementType: 'sales_issue',
          movementDate: delivery.deliveryDate,
          sourceType: 'delivery',
          sourceReference: delivery.number,
          actorId: actor.userId,
          skipAvailabilityCheck: coveredByReservation,
        });

        await tx
          .update(salesOrderLines)
          .set({
            deliveredQuantity: addQuantities(orderLine.deliveredQuantity, line.quantity),
          })
          .where(eq(salesOrderLines.id, orderLine.id));

        if (reservation) {
          const remainingReserved = subtractQuantities(reservation.quantity, line.quantity);
          if (remainingReserved.startsWith('-') || remainingReserved === '0.000000') {
            await tx
              .update(reservations)
              .set({ status: 'released', releasedAt: new Date(), updatedAt: new Date() })
              .where(eq(reservations.id, reservation.id));
          } else {
            await tx
              .update(reservations)
              .set({ quantity: remainingReserved, updatedAt: new Date() })
              .where(eq(reservations.id, reservation.id));
          }
          await tx
            .update(stockBalances)
            .set({
              reserved: subtractQuantities(balance.reserved, line.quantity),
              updatedAt: new Date(),
            })
            .where(eq(stockBalances.id, balance.id));
        }
      }

      const [posted] = await tx
        .update(deliveries)
        .set({ status: 'POSTED', postedAt: new Date(), updatedAt: new Date() })
        .where(eq(deliveries.id, id))
        .returning();
      await this.salesOrders.updateFulfillmentStatusTx(tx, organizationId, order.id);
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'delivery.posted',
        entityType: 'delivery',
        entityId: id,
        summary: `Posted delivery ${delivery.number}`,
      });
      return posted;
    });
  }
}