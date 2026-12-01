import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  exchangeRates,
  goodsReceiptLines,
  goodsReceipts,
  organizations,
  products,
  purchaseOrderLines,
  purchaseOrders,
  supplierBillLines,
  supplierBills,
  suppliers,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { addQuantities } from '../inventory/inventory-math';
import { calculateVariances, canPostBill, documentTotal, lineTotal } from './procurement-math';
import { nextDocumentNumber } from './numbering';
import { convertToBase } from '../finance/money';
import { CreateSupplierBillDto, PostSupplierBillDto } from './dto';

@Injectable()
export class SupplierBillsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
  ) {}

  create(organizationId: string, dto: CreateSupplierBillDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [supplier] = await tx
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.id, dto.supplierId), eq(suppliers.organizationId, organizationId)))
        .limit(1);
      if (!supplier || supplier.status !== 'active') {
        throw new BadRequestException('Supplier does not exist or is inactive');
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
      }

      const lines = [];
      for (const line of dto.lines) {
        if (addQuantities(line.quantity, '0') === '0.000000') {
          throw new BadRequestException('Bill quantity must be positive');
        }
        const [product] = await tx
          .select()
          .from(products)
          .where(and(eq(products.id, line.productId), eq(products.organizationId, organizationId)))
          .limit(1);
        if (!product || product.status !== 'active') {
          throw new BadRequestException('Product does not exist or is inactive');
        }
        lines.push({
          productId: line.productId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          lineTotal: lineTotal(line.quantity, line.unitPrice),
          receiptLineId: line.receiptLineId ?? null,
          note: line.note?.trim() ?? null,
        });
      }

      const number = await nextDocumentNumber(tx, organizationId, 'supplier_bill', 'BILL');
      const total = documentTotal(lines.map((line) => line.lineTotal));
      const [org] = await tx
        .select({ baseCurrency: organizations.baseCurrency })
        .from(organizations)
        .where(eq(organizations.id, organizationId))
        .limit(1);
      const baseCurrency = org?.baseCurrency ?? 'BDT';
      const currency = dto.currency?.trim().toUpperCase() ?? baseCurrency;
      let baseTotal = total;
      if (currency !== baseCurrency) {
        const [rate] = await tx
          .select()
          .from(exchangeRates)
          .where(
            and(
              eq(exchangeRates.organizationId, organizationId),
              eq(exchangeRates.fromCurrency, currency),
              eq(exchangeRates.toCurrency, baseCurrency),
              eq(exchangeRates.status, 'active'),
            ),
          )
          .limit(1);
        if (!rate) throw new BadRequestException('Exchange rate not configured');
        baseTotal = convertToBase(total, rate.rate);
      }
      const [bill] = await tx
        .insert(supplierBills)
        .values({
          organizationId,
          branchId: actor.branchId,
          number,
          supplierId: dto.supplierId,
          purchaseOrderId: dto.purchaseOrderId ?? null,
          billDate: new Date(dto.billDate),
          reference: dto.reference?.trim() ?? null,
          total,
          currency,
          baseTotal,
        })
        .returning();

      for (const line of lines) {
        await tx.insert(supplierBillLines).values({ billId: bill.id, ...line });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'supplier_bill.created',
        entityType: 'supplier_bill',
        entityId: bill.id,
        summary: `Created supplier bill ${bill.number}`,
      });
      return bill;
    });
  }

  async get(organizationId: string, id: string) {
    const [bill] = await this.db
      .select()
      .from(supplierBills)
      .where(and(eq(supplierBills.id, id), eq(supplierBills.organizationId, organizationId)))
      .limit(1);
    if (!bill) throw new NotFoundException('Supplier bill not found');
    const lines = await this.db
      .select()
      .from(supplierBillLines)
      .where(eq(supplierBillLines.billId, id));
    return { ...bill, lines };
  }

  list(organizationId: string, filters: { status?: string; supplierId?: string } = {}, scopeBranchId: string | null = null) {
    const conditions = [eq(supplierBills.organizationId, organizationId)];
    if (filters.status) conditions.push(eq(supplierBills.status, filters.status));
    if (filters.supplierId) conditions.push(eq(supplierBills.supplierId, filters.supplierId));
    if (scopeBranchId) conditions.push(eq(supplierBills.branchId, scopeBranchId));
    return this.db.select().from(supplierBills).where(and(...conditions));
  }

  async matching(organizationId: string, id: string) {
    const bill = await this.get(organizationId, id);
    const resultLines = [];
    for (const line of bill.lines) {
      const received = await this.receivedQuantity(organizationId, bill, line.productId, line.receiptLineId);
      const orderedPrice = await this.orderedPrice(organizationId, bill.purchaseOrderId, line.productId);
      const variance = calculateVariances(line.quantity, line.unitPrice, received, orderedPrice);
      resultLines.push({
        billLineId: line.id,
        productId: line.productId,
        billedQuantity: line.quantity,
        billedUnitPrice: line.unitPrice,
        receivedQuantity: received,
        orderedUnitPrice: orderedPrice,
        ...variance,
      });
    }
    return {
      billId: bill.id,
      hasVariance: resultLines.some((line) => line.hasVariance),
      lines: resultLines,
    };
  }

  async post(
    organizationId: string,
    id: string,
    dto: PostSupplierBillDto,
    actor: RequestUser,
  ) {
    return this.db.transaction(async (tx) => {
      const [bill] = await tx
        .select()
        .from(supplierBills)
        .where(and(eq(supplierBills.id, id), eq(supplierBills.organizationId, organizationId)))
        .for('update');
      if (!bill) throw new NotFoundException('Supplier bill not found');
      if (bill.status === 'POSTED') return bill;
      if (bill.status !== 'DRAFT') throw new BadRequestException('Only a draft bill can be posted');

      const matching = await this.matching(organizationId, id);
      if (!canPostBill(matching.hasVariance, dto.acknowledgeVariance ?? false)) {
        throw new BadRequestException('Bill has variances that must be acknowledged before posting');
      }

      const [posted] = await tx
        .update(supplierBills)
        .set({
          status: 'POSTED',
          acknowledgedVariance: matching.hasVariance,
          postedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(supplierBills.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'supplier_bill.posted',
        entityType: 'supplier_bill',
        entityId: id,
        summary: `Posted supplier bill ${bill.number}`,
      });
      return posted;
    });
  }

  async outstandingPayable(organizationId: string, supplierId: string) {
    const [row] = await this.db
      .select({ amount: sql<string>`coalesce(sum(${supplierBills.total}), 0)` })
      .from(supplierBills)
      .where(
        and(
          eq(supplierBills.organizationId, organizationId),
          eq(supplierBills.supplierId, supplierId),
          eq(supplierBills.status, 'POSTED'),
        ),
      );
    return { supplierId, amount: row.amount };
  }

  private async receivedQuantity(
    organizationId: string,
    bill: typeof supplierBills.$inferSelect,
    productId: string,
    receiptLineId: string | null,
  ) {
    if (receiptLineId) {
      const [line] = await this.db
        .select({ acceptedQuantity: goodsReceiptLines.acceptedQuantity })
        .from(goodsReceiptLines)
        .innerJoin(goodsReceipts, eq(goodsReceiptLines.receiptId, goodsReceipts.id))
        .where(
          and(
            eq(goodsReceiptLines.id, receiptLineId),
            eq(goodsReceipts.organizationId, organizationId),
          ),
        )
        .limit(1);
      return line?.acceptedQuantity ?? '0.000000';
    }
    if (!bill.purchaseOrderId) return '0.000000';

    const [row] = await this.db
      .select({ total: sql<string>`coalesce(sum(${goodsReceiptLines.acceptedQuantity}), 0)` })
      .from(goodsReceiptLines)
      .innerJoin(goodsReceipts, eq(goodsReceiptLines.receiptId, goodsReceipts.id))
      .where(
        and(
          eq(goodsReceipts.organizationId, organizationId),
          eq(goodsReceipts.purchaseOrderId, bill.purchaseOrderId),
          eq(goodsReceipts.status, 'POSTED'),
          eq(goodsReceiptLines.productId, productId),
        ),
      );
    return row.total;
  }

  private async orderedPrice(
    organizationId: string,
    purchaseOrderId: string | null,
    productId: string,
  ) {
    if (!purchaseOrderId) return '0.000000';
    const [line] = await this.db
      .select({ unitPrice: purchaseOrderLines.unitPrice })
      .from(purchaseOrderLines)
      .innerJoin(purchaseOrders, eq(purchaseOrderLines.orderId, purchaseOrders.id))
      .where(
        and(
          eq(purchaseOrders.organizationId, organizationId),
          eq(purchaseOrders.id, purchaseOrderId),
          eq(purchaseOrderLines.productId, productId),
        ),
      )
      .limit(1);
    return line?.unitPrice ?? '0.000000';
  }
}
