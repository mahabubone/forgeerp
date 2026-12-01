import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  creditNoteLines,
  creditNotes,
  customerReturnLines,
  customerReturns,
  customers,
  deliveryLines,
  deliveries,
  warehouses,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { StockService } from '../inventory/stock.service';
import { JournalsService } from '../finance/journals.service';
import { financeAccountMap } from '../finance/account-map';
import { nextDocumentNumber } from '../procurement/numbering';
import { salesLineTotal } from './sales-math';
import { exceedsQuantity, sumLineTotals } from './returns-math';
import { CreateCustomerReturnDto } from './returns-dto';

@Injectable()
export class SalesReturnsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(StockService) private readonly stock: StockService,
    @Inject(JournalsService) private readonly journals: JournalsService,
  ) {}

  list(organizationId: string, scopeBranchId: string | null = null) {
    const conditions = [eq(customerReturns.organizationId, organizationId)];
    if (scopeBranchId) conditions.push(eq(customerReturns.branchId, scopeBranchId));
    return this.db.select().from(customerReturns).where(and(...conditions));
  }

  async get(organizationId: string, id: string) {
    const [record] = await this.db
      .select()
      .from(customerReturns)
      .where(and(eq(customerReturns.id, id), eq(customerReturns.organizationId, organizationId)))
      .limit(1);
    if (!record) throw new NotFoundException('Customer return not found');
    const lines = await this.db
      .select()
      .from(customerReturnLines)
      .where(eq(customerReturnLines.returnId, id));
    return { ...record, lines };
  }

  listCreditNotes(organizationId: string, scopeBranchId: string | null = null) {
    const conditions = [eq(creditNotes.organizationId, organizationId)];
    if (scopeBranchId) conditions.push(eq(creditNotes.branchId, scopeBranchId));
    return this.db.select().from(creditNotes).where(and(...conditions));
  }

  async getCreditNote(organizationId: string, id: string) {
    const [record] = await this.db
      .select()
      .from(creditNotes)
      .where(and(eq(creditNotes.id, id), eq(creditNotes.organizationId, organizationId)))
      .limit(1);
    if (!record) throw new NotFoundException('Credit note not found');
    const lines = await this.db
      .select()
      .from(creditNoteLines)
      .where(eq(creditNoteLines.creditNoteId, id));
    return { ...record, lines };
  }

  create(organizationId: string, dto: CreateCustomerReturnDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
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
        throw new BadRequestException('Warehouse is inactive or missing');
      }

      let deliveryLinesForProduct: { id: string; productId: string; quantity: string }[] = [];
      if (dto.deliveryId) {
        const [delivery] = await tx
          .select()
          .from(deliveries)
          .where(and(eq(deliveries.id, dto.deliveryId), eq(deliveries.organizationId, organizationId)))
          .limit(1);
        if (!delivery || delivery.status !== 'POSTED') {
          throw new BadRequestException('Only a posted delivery can be returned');
        }
        deliveryLinesForProduct = await tx
          .select({ id: deliveryLines.id, productId: deliveryLines.productId, quantity: deliveryLines.quantity })
          .from(deliveryLines)
          .where(eq(deliveryLines.deliveryId, delivery.id));
      }

      const prepared = dto.lines.map((line) => {
        const match = deliveryLinesForProduct.find((dl) => dl.productId === line.productId);
        if (match && exceedsQuantity(line.quantity, match.quantity)) {
          throw new BadRequestException('Returned quantity exceeds the delivered quantity');
        }
        return {
          productId: line.productId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          lineTotal: salesLineTotal(line.quantity, line.unitPrice),
        };
      });

      const number = await nextDocumentNumber(tx, organizationId, 'customer_return', 'CR');
      const [record] = await tx
        .insert(customerReturns)
        .values({
          organizationId,
          branchId: actor.branchId,
          number,
          customerId: dto.customerId,
          warehouseId: dto.warehouseId,
          deliveryId: dto.deliveryId ?? null,
          invoiceId: dto.invoiceId ?? null,
          returnDate: new Date(dto.returnDate),
          reason: dto.reason.trim(),
        })
        .returning();
      for (const line of prepared) {
        await tx.insert(customerReturnLines).values({ returnId: record.id, ...line });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'customer_return.created',
        entityType: 'customer_return',
        entityId: record.id,
        summary: `Created customer return ${record.number}`,
      });
      return record;
    });
  }

  post(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [record] = await tx
        .select()
        .from(customerReturns)
        .where(and(eq(customerReturns.id, id), eq(customerReturns.organizationId, organizationId)))
        .for('update');
      if (!record) throw new NotFoundException('Customer return not found');
      if (record.status !== 'DRAFT') throw new BadRequestException('Only a draft return can be posted');

      const lines = await tx
        .select()
        .from(customerReturnLines)
        .where(eq(customerReturnLines.returnId, id));

      for (const line of lines) {
        await this.stock.applyInboundTx(tx, {
          organizationId,
          productId: line.productId,
          warehouseId: record.warehouseId,
          quantity: line.quantity,
          unitCost: line.unitPrice,
          movementType: 'customer_return',
          movementDate: record.returnDate,
          sourceType: 'customer_return',
          sourceReference: record.number,
          actorId: actor.userId,
        });
      }
      const totalValue = sumLineTotals(lines.map((line) => line.lineTotal));

      const accountMap = await financeAccountMap(tx, organizationId);
      if (!accountMap.ar || !accountMap.revenue) {
        throw new BadRequestException('AR and revenue accounts must be configured');
      }
      const creditNumber = await nextDocumentNumber(tx, organizationId, 'credit_note', 'CN');
      const [creditNote] = await tx
        .insert(creditNotes)
        .values({
          organizationId,
          branchId: record.branchId,
          number: creditNumber,
          customerId: record.customerId,
          customerReturnId: record.id,
          invoiceId: record.invoiceId,
          creditDate: record.returnDate,
          total: totalValue,
        })
        .returning();
      for (const line of lines) {
        await tx.insert(creditNoteLines).values({
          creditNoteId: creditNote.id,
          productId: line.productId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          lineTotal: line.lineTotal,
        });
      }
      const journal = await this.journals.createInTx(
        tx,
        organizationId,
        {
          postingDate: new Date(record.returnDate).toISOString().slice(0, 10),
          description: `Credit note ${creditNote.number}`,
          sourceType: 'credit_note',
          sourceId: creditNote.id,
          lines: [
            { accountId: accountMap.revenue, debit: totalValue, credit: '0' },
            { accountId: accountMap.ar, debit: '0', credit: totalValue },
          ],
        },
        actor,
      );
      await this.journals.postInTx(tx, organizationId, journal.id, actor);
      await tx
        .update(creditNotes)
        .set({ status: 'POSTED', journalId: journal.id, updatedAt: new Date() })
        .where(eq(creditNotes.id, creditNote.id));

      const [posted] = await tx
        .update(customerReturns)
        .set({ status: 'POSTED', postedAt: new Date(), creditNoteId: creditNote.id, updatedAt: new Date() })
        .where(eq(customerReturns.id, id))
        .returning();
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'customer_return.posted',
        entityType: 'customer_return',
        entityId: id,
        summary: `Posted customer return ${record.number}`,
      });
      return posted;
    });
  }
}