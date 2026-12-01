import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  goodsReceipts,
  products,
  purchaseOrderLines,
  purchaseOrders,
  suppliers,
  units,
  warehouses,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { lineTotal, remainingQuantity } from './procurement-math';
import { nextDocumentNumber, type Transaction } from './numbering';
import { CreatePurchaseOrderDto, RejectDocumentDto } from './dto';

export interface OrderFilters {
  status?: string;
  supplierId?: string;
}

@Injectable()
export class PurchaseOrdersService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  create(organizationId: string, dto: CreatePurchaseOrderDto, actor: RequestUser) {
    return this.db.transaction((tx) => this.createInTx(tx, organizationId, dto, actor));
  }

  async createInTx(
    tx: Transaction,
    organizationId: string,
    dto: CreatePurchaseOrderDto,
    actor: RequestUser,
  ) {
    const [supplier] = await tx
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, dto.supplierId), eq(suppliers.organizationId, organizationId)))
      .limit(1);
    if (!supplier || supplier.status !== 'active') {
      throw new BadRequestException('Supplier does not exist or is inactive');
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
    if (dto.lines.length === 0) throw new BadRequestException('At least one line is required');

    const lineValues: Array<{
      productId: string;
      quantity: string;
      unitId: string;
      unitPrice: string;
      lineTotal: string;
      note: string | null;
    }> = [];
    for (const line of dto.lines) {
      await this.requireLineReferences(tx, organizationId, line.productId, line.unitId);
      lineValues.push({
        productId: line.productId,
        quantity: line.quantity,
        unitId: line.unitId,
        unitPrice: line.unitPrice,
        lineTotal: lineTotal(line.quantity, line.unitPrice),
        note: line.note?.trim() ?? null,
      });
    }

    const number = await nextDocumentNumber(tx, organizationId, 'purchase_order', 'PO');
    const [order] = await tx
      .insert(purchaseOrders)
      .values({
        organizationId,
          branchId: actor.branchId,
        number,
        supplierId: dto.supplierId,
        warehouseId: dto.warehouseId,
        requisitionId: dto.requisitionId ?? null,
        orderDate: new Date(dto.orderDate),
        expectedDate: dto.expectedDate ? new Date(dto.expectedDate) : null,
        paymentTerms: dto.paymentTerms?.trim() ?? null,
        notes: dto.notes?.trim() ?? null,
      })
      .returning();

    for (const line of lineValues) {
      await tx.insert(purchaseOrderLines).values({ orderId: order.id, ...line });
    }
    await tx.insert(auditLogs).values({
      organizationId,
      actorId: actor.userId,
      action: 'purchase_order.created',
      entityType: 'purchase_order',
      entityId: order.id,
      summary: `Created purchase order ${order.number}`,
    });
    return order;
  }

  async get(organizationId: string, id: string) {
    const [order] = await this.db
      .select()
      .from(purchaseOrders)
      .where(and(eq(purchaseOrders.id, id), eq(purchaseOrders.organizationId, organizationId)))
      .limit(1);
    if (!order) throw new NotFoundException('Purchase order not found');

    const lines = await this.db
      .select()
      .from(purchaseOrderLines)
      .where(eq(purchaseOrderLines.orderId, id));
    return {
      ...order,
      lines: lines.map((line) => ({
        ...line,
        remainingQuantity: remainingQuantity(line.quantity, line.receivedQuantity),
      })),
    };
  }

  list(organizationId: string, filters: OrderFilters = {}, scopeBranchId: string | null = null) {
    const conditions = [eq(purchaseOrders.organizationId, organizationId)];
    if (filters.status) conditions.push(eq(purchaseOrders.status, filters.status));
    if (filters.supplierId) conditions.push(eq(purchaseOrders.supplierId, filters.supplierId));
    if (scopeBranchId) conditions.push(eq(purchaseOrders.branchId, scopeBranchId));
    return this.db.select().from(purchaseOrders).where(and(...conditions));
  }

  submit(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['DRAFT'], 'SUBMITTED', actor, {
      submittedAt: new Date(),
    });
  }

  approve(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['SUBMITTED'], 'APPROVED', actor, {
      approvedAt: new Date(),
    });
  }

  reject(organizationId: string, id: string, dto: RejectDocumentDto, actor: RequestUser) {
    return this.transition(organizationId, id, ['SUBMITTED'], 'REJECTED', actor, {
      rejectedReason: dto.reason,
    });
  }

  markSent(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['APPROVED'], 'SENT', actor, {
      sentAt: new Date(),
    });
  }

  close(organizationId: string, id: string, actor: RequestUser) {
    return this.transition(organizationId, id, ['RECEIVED'], 'CLOSED', actor, {
      closedAt: new Date(),
    });
  }

  async cancel(organizationId: string, id: string, actor: RequestUser) {
    const receipts = await this.db
      .select({ id: goodsReceipts.id })
      .from(goodsReceipts)
      .where(and(eq(goodsReceipts.purchaseOrderId, id), eq(goodsReceipts.status, 'POSTED')))
      .limit(1);
    if (receipts.length > 0) {
      throw new BadRequestException('Cannot cancel an order with posted receipts');
    }
    return this.transition(organizationId, id, ['DRAFT', 'SUBMITTED'], 'CANCELLED', actor, {});
  }

  async getReceivables(organizationId: string, id: string) {
    const order = await this.get(organizationId, id);
    if (!['APPROVED', 'SENT', 'PARTIALLY_RECEIVED'].includes(order.status)) {
      throw new BadRequestException('Order is not receivable');
    }
    return order.lines.filter((line) => line.remainingQuantity !== '0.000000');
  }

  async updateReceiptStatusTx(tx: Transaction, organizationId: string, orderId: string) {
    const lines = await tx
      .select()
      .from(purchaseOrderLines)
      .where(eq(purchaseOrderLines.orderId, orderId));
    const complete = lines.every((line) => remainingQuantity(line.quantity, line.receivedQuantity) === '0.000000');
    const anyReceived = lines.some((line) => line.receivedQuantity !== '0.000000');
    const status = complete ? 'RECEIVED' : anyReceived ? 'PARTIALLY_RECEIVED' : 'SENT';
    await tx
      .update(purchaseOrders)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(purchaseOrders.id, orderId), eq(purchaseOrders.organizationId, organizationId)));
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
        .from(purchaseOrders)
        .where(and(eq(purchaseOrders.id, id), eq(purchaseOrders.organizationId, organizationId)))
        .for('update');
      if (!order) throw new NotFoundException('Purchase order not found');
      if (!from.includes(order.status)) {
        throw new BadRequestException(`Invalid transition from ${order.status} to ${to}`);
      }
      const [updated] = await tx
        .update(purchaseOrders)
        .set({ status: to, ...extra, updatedAt: new Date() })
        .where(eq(purchaseOrders.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: `purchase_order.${to.toLowerCase()}`,
        entityType: 'purchase_order',
        entityId: id,
        summary: `Purchase order ${order.number} moved to ${to}`,
      });
      return updated;
    });
  }

  private async requireLineReferences(
    tx: Transaction,
    organizationId: string,
    productId: string,
    unitId: string,
  ) {
    const [product] = await tx
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.organizationId, organizationId)))
      .limit(1);
    if (!product || product.status !== 'active') {
      throw new BadRequestException('Product does not exist or is inactive');
    }
    const [unit] = await tx
      .select()
      .from(units)
      .where(and(eq(units.id, unitId), eq(units.organizationId, organizationId)))
      .limit(1);
    if (!unit || unit.status !== 'active') {
      throw new BadRequestException('Unit does not exist or is inactive');
    }
  }
}
