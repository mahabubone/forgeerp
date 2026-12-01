import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  goodsReceiptLines,
  goodsReceipts,
  products,
  purchaseOrderLines,
  purchaseOrders,
  warehouses,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { StockService } from '../inventory/stock.service';
import { addQuantities, subtractQuantities } from '../inventory/inventory-math';
import { remainingQuantity } from './procurement-math';
import { PurchaseOrdersService } from './purchase-orders.service';
import { nextDocumentNumber } from './numbering';
import { CreateGoodsReceiptDto } from './dto';

@Injectable()
export class GoodsReceiptsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(StockService) private readonly stock: StockService,
    @Inject(PurchaseOrdersService) private readonly purchaseOrders: PurchaseOrdersService,
  ) {}

  create(organizationId: string, dto: CreateGoodsReceiptDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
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
      if (dto.purchaseOrderId) {
        const [order] = await tx
          .select()
          .from(purchaseOrders)
          .where(
            and(
              eq(purchaseOrders.id, dto.purchaseOrderId),
              eq(purchaseOrders.organizationId, organizationId),
            ),
          )
          .limit(1);
        if (!order) throw new BadRequestException('Purchase order not found');
        if (!['APPROVED', 'SENT', 'PARTIALLY_RECEIVED'].includes(order.status)) {
          throw new BadRequestException('Purchase order is not receivable');
        }
      }

      for (const line of dto.lines) {
        await this.validateLine(tx, organizationId, line);
      }

      const number = await nextDocumentNumber(tx, organizationId, 'goods_receipt', 'GRN');
      const [receipt] = await tx
        .insert(goodsReceipts)
        .values({
          organizationId,
          branchId: actor.branchId,
          number,
          warehouseId: dto.warehouseId,
          receiptDate: new Date(dto.receiptDate),
          sourceType: dto.sourceType,
          purchaseOrderId: dto.purchaseOrderId ?? null,
          notes: dto.notes?.trim() ?? null,
        })
        .returning();

      for (const line of dto.lines) {
        await tx.insert(goodsReceiptLines).values({
          receiptId: receipt.id,
          purchaseOrderLineId: line.purchaseOrderLineId ?? null,
          productId: line.productId,
          receivedQuantity: line.receivedQuantity,
          acceptedQuantity: line.acceptedQuantity,
          rejectedQuantity: line.rejectedQuantity ?? '0',
          unitCost: line.unitCost ?? null,
          note: line.note?.trim() ?? null,
        });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'goods_receipt.created',
        entityType: 'goods_receipt',
        entityId: receipt.id,
        summary: `Created goods receipt ${receipt.number}`,
      });
      return receipt;
    });
  }

  async get(organizationId: string, id: string) {
    const [receipt] = await this.db
      .select()
      .from(goodsReceipts)
      .where(and(eq(goodsReceipts.id, id), eq(goodsReceipts.organizationId, organizationId)))
      .limit(1);
    if (!receipt) throw new NotFoundException('Goods receipt not found');
    const lines = await this.db
      .select()
      .from(goodsReceiptLines)
      .where(eq(goodsReceiptLines.receiptId, id));
    return { ...receipt, lines };
  }

  list(organizationId: string, filters: { status?: string; purchaseOrderId?: string } = {}, scopeBranchId: string | null = null) {
    const conditions = [eq(goodsReceipts.organizationId, organizationId)];
    if (filters.status) conditions.push(eq(goodsReceipts.status, filters.status));
    if (filters.purchaseOrderId) {
      conditions.push(eq(goodsReceipts.purchaseOrderId, filters.purchaseOrderId));
    }
    if (scopeBranchId) conditions.push(eq(goodsReceipts.branchId, scopeBranchId));
    return this.db.select().from(goodsReceipts).where(and(...conditions));
  }

  post(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [receipt] = await tx
        .select()
        .from(goodsReceipts)
        .where(and(eq(goodsReceipts.id, id), eq(goodsReceipts.organizationId, organizationId)))
        .for('update');
      if (!receipt) throw new NotFoundException('Goods receipt not found');
      if (receipt.status !== 'DRAFT') throw new BadRequestException('Only a draft receipt can be posted');

      const lines = await tx
        .select()
        .from(goodsReceiptLines)
        .where(eq(goodsReceiptLines.receiptId, id));

      for (const line of lines) {
        if (line.purchaseOrderLineId) {
          if (!receipt.purchaseOrderId) {
            throw new BadRequestException('Receipt line references an order without a purchase order');
          }
          const [orderLine] = await tx
            .select()
            .from(purchaseOrderLines)
            .where(eq(purchaseOrderLines.id, line.purchaseOrderLineId))
            .for('update');
          if (!orderLine) throw new BadRequestException('Purchase order line not found');
          const remaining = remainingQuantity(orderLine.quantity, orderLine.receivedQuantity);
          if (subtractQuantities(remaining, line.acceptedQuantity).startsWith('-')) {
            throw new BadRequestException('Received quantity exceeds the remaining order quantity');
          }
          await tx
            .update(purchaseOrderLines)
            .set({
              receivedQuantity: addQuantities(orderLine.receivedQuantity, line.receivedQuantity),
              rejectedQuantity: addQuantities(orderLine.rejectedQuantity, line.rejectedQuantity),
            })
            .where(eq(purchaseOrderLines.id, orderLine.id));
        }

        if (addQuantities(line.acceptedQuantity, '0') !== '0.000000') {
          await this.stock.applyInboundTx(tx, {
            organizationId,
            productId: line.productId,
            warehouseId: receipt.warehouseId,
            quantity: line.acceptedQuantity,
            unitCost: line.unitCost,
            movementType: 'purchase_receipt',
            movementDate: receipt.receiptDate,
            sourceType: 'goods_receipt',
            sourceReference: receipt.number,
            actorId: actor.userId,
          });
        }
      }

      const [posted] = await tx
        .update(goodsReceipts)
        .set({ status: 'POSTED', postedAt: new Date(), updatedAt: new Date() })
        .where(eq(goodsReceipts.id, id))
        .returning();

      if (receipt.purchaseOrderId) {
        await this.purchaseOrders.updateReceiptStatusTx(
          tx,
          organizationId,
          receipt.purchaseOrderId,
        );
      }

      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'goods_receipt.posted',
        entityType: 'goods_receipt',
        entityId: id,
        summary: `Posted goods receipt ${receipt.number}`,
      });
      return posted;
    });
  }

  private async validateLine(
    tx: Parameters<Parameters<Database['transaction']>[0]>[0],
    organizationId: string,
    line: CreateGoodsReceiptDto['lines'][number],
  ) {
    const [product] = await tx
      .select()
      .from(products)
      .where(and(eq(products.id, line.productId), eq(products.organizationId, organizationId)))
      .limit(1);
    if (!product || product.status !== 'active') {
      throw new BadRequestException('Product does not exist or is inactive');
    }
    const rejected = line.rejectedQuantity ?? '0';
    if (addQuantities(line.acceptedQuantity, rejected) !== addQuantities(line.receivedQuantity, '0')) {
      throw new BadRequestException('Accepted and rejected quantities must equal the received quantity');
    }
  }
}
