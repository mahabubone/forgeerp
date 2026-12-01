import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  adjustmentLines,
  auditLogs,
  countLines,
  stockAdjustments,
  stockCounts,
  transferLines,
  transfers,
  warehouses,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { StockService } from './stock.service';
import { addQuantities } from './inventory-math';
import { nextDocumentNumber } from '../procurement/numbering';
import { countVariance } from './gap-math';
import { CreateAdjustmentDto, CreateStockCountDto, CreateTransferDto } from './gap-dto';

@Injectable()
export class InventoryGapService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(StockService) private readonly stock: StockService,
  ) {}

  listTransfers(organizationId: string) {
    return this.db.select().from(transfers).where(eq(transfers.organizationId, organizationId));
  }

  async getTransfer(organizationId: string, id: string) {
    const [transfer] = await this.db.select().from(transfers).where(and(eq(transfers.id, id), eq(transfers.organizationId, organizationId))).limit(1);
    if (!transfer) throw new NotFoundException('Transfer not found');
    const lines = await this.db.select().from(transferLines).where(eq(transferLines.transferId, id));
    return { ...transfer, lines };
  }

  createTransfer(organizationId: string, dto: CreateTransferDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      if (dto.sourceWarehouseId === dto.destinationWarehouseId) throw new BadRequestException('Source and destination must differ');
      for (const id of [dto.sourceWarehouseId, dto.destinationWarehouseId]) {
        const [warehouse] = await tx.select().from(warehouses).where(and(eq(warehouses.id, id), eq(warehouses.organizationId, organizationId))).limit(1);
        if (!warehouse || warehouse.status !== 'active') throw new BadRequestException('Warehouse is inactive or missing');
      }
      const number = await nextDocumentNumber(tx, organizationId, 'transfer', 'TR');
      const [transfer] = await tx.insert(transfers).values({
        organizationId, number, sourceWarehouseId: dto.sourceWarehouseId,
        destinationWarehouseId: dto.destinationWarehouseId,
        transferDate: new Date(dto.transferDate), notes: dto.notes?.trim() ?? null,
      }).returning();
      for (const line of dto.lines) {
        await tx.insert(transferLines).values({ transferId: transfer.id, productId: line.productId, quantity: line.quantity, unitId: line.unitId });
      }
      await tx.insert(auditLogs).values({ organizationId, actorId: actor.userId, action: 'transfer.created', entityType: 'transfer', entityId: transfer.id, summary: `Created transfer ${transfer.number}` });
      return transfer;
    });
  }

  postTransfer(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [transfer] = await tx.select().from(transfers).where(and(eq(transfers.id, id), eq(transfers.organizationId, organizationId))).for('update');
      if (!transfer) throw new NotFoundException('Transfer not found');
      if (transfer.status !== 'DRAFT') throw new BadRequestException('Only a draft transfer can be posted');
      const lines = await tx.select().from(transferLines).where(eq(transferLines.transferId, id));
      for (const line of lines) {
        await this.stock.applyOutboundTx(tx, {
          organizationId, productId: line.productId, warehouseId: transfer.sourceWarehouseId,
          quantity: line.quantity, movementType: 'transfer_out', movementDate: transfer.transferDate,
          sourceType: 'transfer', sourceReference: transfer.number, transferReference: transfer.number, actorId: actor.userId,
        });
        await this.stock.applyInboundTx(tx, {
          organizationId, productId: line.productId, warehouseId: transfer.destinationWarehouseId,
          quantity: line.quantity, movementType: 'transfer_in', movementDate: transfer.transferDate,
          sourceType: 'transfer', sourceReference: transfer.number, transferReference: transfer.number, actorId: actor.userId,
        });
      }
      const [posted] = await tx.update(transfers).set({ status: 'POSTED', postedAt: new Date(), updatedAt: new Date() }).where(eq(transfers.id, id)).returning();
      await tx.insert(auditLogs).values({ organizationId, actorId: actor.userId, action: 'transfer.posted', entityType: 'transfer', entityId: id, summary: `Posted transfer ${transfer.number}` });
      return posted;
    });
  }

  listAdjustments(organizationId: string) {
    return this.db.select().from(stockAdjustments).where(eq(stockAdjustments.organizationId, organizationId));
  }

  async getAdjustment(organizationId: string, id: string) {
    const [adjustment] = await this.db.select().from(stockAdjustments).where(and(eq(stockAdjustments.id, id), eq(stockAdjustments.organizationId, organizationId))).limit(1);
    if (!adjustment) throw new NotFoundException('Adjustment not found');
    const lines = await this.db.select().from(adjustmentLines).where(eq(adjustmentLines.adjustmentId, id));
    return { ...adjustment, lines };
  }

  createAdjustment(organizationId: string, dto: CreateAdjustmentDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const number = await nextDocumentNumber(tx, organizationId, 'stock_adjustment', 'ADJ');
      const [adjustment] = await tx.insert(stockAdjustments).values({
        organizationId, number, warehouseId: dto.warehouseId,
        adjustmentDate: new Date(dto.adjustmentDate), reason: dto.reason,
      }).returning();
      for (const line of dto.lines) {
        await tx.insert(adjustmentLines).values({ adjustmentId: adjustment.id, productId: line.productId, quantity: line.quantity });
      }
      await tx.insert(auditLogs).values({ organizationId, actorId: actor.userId, action: 'stock_adjustment.created', entityType: 'stock_adjustment', entityId: adjustment.id, summary: `Created adjustment ${adjustment.number}` });
      return adjustment;
    });
  }

  postAdjustment(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [adjustment] = await tx.select().from(stockAdjustments).where(and(eq(stockAdjustments.id, id), eq(stockAdjustments.organizationId, organizationId))).for('update');
      if (!adjustment) throw new NotFoundException('Adjustment not found');
      if (adjustment.status !== 'DRAFT') throw new BadRequestException('Only a draft adjustment can be posted');
      const lines = await tx.select().from(adjustmentLines).where(eq(adjustmentLines.adjustmentId, id));
      for (const line of lines) {
        const isIncrease = !line.quantity.startsWith('-');
        const quantity = isIncrease ? line.quantity : line.quantity.slice(1);
        if (addQuantities(quantity, '0') === '0.000000') continue;
        if (isIncrease) {
          await this.stock.applyInboundTx(tx, { organizationId, productId: line.productId, warehouseId: adjustment.warehouseId, quantity, movementType: 'adjustment_in', movementDate: adjustment.adjustmentDate, sourceType: 'stock_adjustment', sourceReference: adjustment.number, actorId: actor.userId });
        } else {
          await this.stock.applyOutboundTx(tx, { organizationId, productId: line.productId, warehouseId: adjustment.warehouseId, quantity, movementType: 'adjustment_out', movementDate: adjustment.adjustmentDate, sourceType: 'stock_adjustment', sourceReference: adjustment.number, actorId: actor.userId });
        }
      }
      const [posted] = await tx.update(stockAdjustments).set({ status: 'POSTED', postedAt: new Date(), updatedAt: new Date() }).where(eq(stockAdjustments.id, id)).returning();
      await tx.insert(auditLogs).values({ organizationId, actorId: actor.userId, action: 'stock_adjustment.posted', entityType: 'stock_adjustment', entityId: id, summary: `Posted adjustment ${adjustment.number}` });
      return posted;
    });
  }

  listCounts(organizationId: string) {
    return this.db.select().from(stockCounts).where(eq(stockCounts.organizationId, organizationId));
  }

  async getCount(organizationId: string, id: string) {
    const [count] = await this.db.select().from(stockCounts).where(and(eq(stockCounts.id, id), eq(stockCounts.organizationId, organizationId))).limit(1);
    if (!count) throw new NotFoundException('Stock count not found');
    const lines = await this.db.select().from(countLines).where(eq(countLines.countId, id));
    return { ...count, lines: lines.map((line) => ({ ...line, variance: countVariance(line.systemQuantity, line.countedQuantity) })) };
  }

  createCount(organizationId: string, dto: CreateStockCountDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const number = await nextDocumentNumber(tx, organizationId, 'stock_count', 'CNT');
      const [count] = await tx.insert(stockCounts).values({ organizationId, number, warehouseId: dto.warehouseId, countDate: new Date(dto.countDate) }).returning();
      for (const line of dto.lines) {
        await tx.insert(countLines).values({ countId: count.id, productId: line.productId, systemQuantity: line.systemQuantity, countedQuantity: line.countedQuantity });
      }
      await tx.insert(auditLogs).values({ organizationId, actorId: actor.userId, action: 'stock_count.created', entityType: 'stock_count', entityId: count.id, summary: `Created count ${count.number}` });
      return count;
    });
  }

  postCount(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [count] = await tx.select().from(stockCounts).where(and(eq(stockCounts.id, id), eq(stockCounts.organizationId, organizationId))).for('update');
      if (!count) throw new NotFoundException('Stock count not found');
      if (count.status !== 'DRAFT') throw new BadRequestException('Only a draft count can be posted');
      const lines = await tx.select().from(countLines).where(eq(countLines.countId, id));
      for (const line of lines) {
        const variance = countVariance(line.systemQuantity, line.countedQuantity);
        if (variance === '0.000000') continue;
        if (!variance.startsWith('-')) {
          await this.stock.applyInboundTx(tx, { organizationId, productId: line.productId, warehouseId: count.warehouseId, quantity: variance, movementType: 'adjustment_in', movementDate: count.countDate, sourceType: 'stock_count', sourceReference: count.number, actorId: actor.userId });
        } else {
          await this.stock.applyOutboundTx(tx, { organizationId, productId: line.productId, warehouseId: count.warehouseId, quantity: variance.slice(1), movementType: 'adjustment_out', movementDate: count.countDate, sourceType: 'stock_count', sourceReference: count.number, actorId: actor.userId });
        }
      }
      const [posted] = await tx.update(stockCounts).set({ status: 'POSTED', postedAt: new Date(), updatedAt: new Date() }).where(eq(stockCounts.id, id)).returning();
      await tx.insert(auditLogs).values({ organizationId, actorId: actor.userId, action: 'stock_count.posted', entityType: 'stock_count', entityId: id, summary: `Posted count ${count.number}` });
      return posted;
    });
  }
}