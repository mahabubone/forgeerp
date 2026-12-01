import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  goodsReceiptLines,
  goodsReceipts,
  supplierReturnLines,
  supplierReturns,
  suppliers,
  warehouses,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { StockService } from '../inventory/stock.service';
import { nextDocumentNumber } from './numbering';
import { exceedsQuantity } from '../sales/returns-math';
import { CreateSupplierReturnDto } from '../sales/returns-dto';

@Injectable()
export class SupplierReturnsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(StockService) private readonly stock: StockService,
  ) {}

  list(organizationId: string, scopeBranchId: string | null = null) {
    const conditions = [eq(supplierReturns.organizationId, organizationId)];
    if (scopeBranchId) conditions.push(eq(supplierReturns.branchId, scopeBranchId));
    return this.db.select().from(supplierReturns).where(and(...conditions));
  }

  async get(organizationId: string, id: string) {
    const [record] = await this.db
      .select()
      .from(supplierReturns)
      .where(and(eq(supplierReturns.id, id), eq(supplierReturns.organizationId, organizationId)))
      .limit(1);
    if (!record) throw new NotFoundException('Supplier return not found');
    const lines = await this.db
      .select()
      .from(supplierReturnLines)
      .where(eq(supplierReturnLines.returnId, id));
    return { ...record, lines };
  }

  create(organizationId: string, dto: CreateSupplierReturnDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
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
        .where(and(eq(warehouses.id, dto.warehouseId), eq(warehouses.organizationId, organizationId)))
        .limit(1);
      if (!warehouse || warehouse.status !== 'active') {
        throw new BadRequestException('Warehouse is inactive or missing');
      }

      let receiptLines: { productId: string; acceptedQuantity: string }[] = [];
      if (dto.receiptId) {
        const [receipt] = await tx
          .select()
          .from(goodsReceipts)
          .where(and(eq(goodsReceipts.id, dto.receiptId), eq(goodsReceipts.organizationId, organizationId)))
          .limit(1);
        if (!receipt || receipt.status !== 'POSTED') {
          throw new BadRequestException('Only a posted receipt can be returned');
        }
        receiptLines = await tx
          .select({ productId: goodsReceiptLines.productId, acceptedQuantity: goodsReceiptLines.acceptedQuantity })
          .from(goodsReceiptLines)
          .where(eq(goodsReceiptLines.receiptId, receipt.id));
      }

      for (const line of dto.lines) {
        const match = receiptLines.find((rl) => rl.productId === line.productId);
        if (match && exceedsQuantity(line.quantity, match.acceptedQuantity)) {
          throw new BadRequestException('Returned quantity exceeds the received quantity');
        }
      }

      const number = await nextDocumentNumber(tx, organizationId, 'supplier_return', 'SR');
      const [record] = await tx
        .insert(supplierReturns)
        .values({
          organizationId,
          branchId: actor.branchId,
          number,
          supplierId: dto.supplierId,
          warehouseId: dto.warehouseId,
          receiptId: dto.receiptId ?? null,
          returnDate: new Date(dto.returnDate),
          reason: dto.reason.trim(),
        })
        .returning();
      for (const line of dto.lines) {
        await tx.insert(supplierReturnLines).values({
          returnId: record.id,
          productId: line.productId,
          quantity: line.quantity,
        });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'supplier_return.created',
        entityType: 'supplier_return',
        entityId: record.id,
        summary: `Created supplier return ${record.number}`,
      });
      return record;
    });
  }

  post(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [record] = await tx
        .select()
        .from(supplierReturns)
        .where(and(eq(supplierReturns.id, id), eq(supplierReturns.organizationId, organizationId)))
        .for('update');
      if (!record) throw new NotFoundException('Supplier return not found');
      if (record.status !== 'DRAFT') throw new BadRequestException('Only a draft return can be posted');

      const lines = await tx
        .select()
        .from(supplierReturnLines)
        .where(eq(supplierReturnLines.returnId, id));
      for (const line of lines) {
        await this.stock.applyOutboundTx(tx, {
          organizationId,
          productId: line.productId,
          warehouseId: record.warehouseId,
          quantity: line.quantity,
          movementType: 'supplier_return',
          movementDate: record.returnDate,
          sourceType: 'supplier_return',
          sourceReference: record.number,
          actorId: actor.userId,
        });
      }
      const [posted] = await tx
        .update(supplierReturns)
        .set({ status: 'POSTED', postedAt: new Date(), updatedAt: new Date() })
        .where(eq(supplierReturns.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'supplier_return.posted',
        entityType: 'supplier_return',
        entityId: id,
        summary: `Posted supplier return ${record.number}`,
      });
      return posted;
    });
  }
}