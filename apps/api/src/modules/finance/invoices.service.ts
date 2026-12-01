import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  auditLogs,
  customers,
  deliveryLines,
  deliveries,
  exchangeRates,
  organizations,
  salesInvoiceLines,
  salesInvoices,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { AuditService } from '../access/audit.service';
import { nextDocumentNumber } from '../procurement/numbering';
import { financeAccountMap } from './account-map';
import { JournalsService } from './journals.service';
import { salesLineTotal } from '../sales/sales-math';
import { convertToBase } from './money';
import { CreateInvoiceDto } from './dto';

@Injectable()
export class InvoicesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(JournalsService) private readonly journals: JournalsService,
  ) {}

  list(organizationId: string, status?: string, scopeBranchId: string | null = null) {
    const conditions = [eq(salesInvoices.organizationId, organizationId)];
    if (status) conditions.push(eq(salesInvoices.status, status));
    if (scopeBranchId) conditions.push(eq(salesInvoices.branchId, scopeBranchId));
    return this.db.select().from(salesInvoices).where(and(...conditions));
  }

  async get(organizationId: string, id: string) {
    const [invoice] = await this.db
      .select()
      .from(salesInvoices)
      .where(and(eq(salesInvoices.id, id), eq(salesInvoices.organizationId, organizationId)))
      .limit(1);
    if (!invoice) throw new NotFoundException('Sales invoice not found');
    const lines = await this.db
      .select()
      .from(salesInvoiceLines)
      .where(eq(salesInvoiceLines.invoiceId, id));
    return { ...invoice, lines };
  }

  create(organizationId: string, dto: CreateInvoiceDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [customer] = await tx
        .select()
        .from(customers)
        .where(and(eq(customers.id, dto.customerId), eq(customers.organizationId, organizationId)))
        .limit(1);
      if (!customer || customer.status !== 'active') {
        throw new BadRequestException('Customer does not exist or is inactive');
      }
      const [delivery] = await tx
        .select()
        .from(deliveries)
        .where(
          and(eq(deliveries.id, dto.deliveryId), eq(deliveries.organizationId, organizationId)),
        )
        .limit(1);
      if (!delivery || delivery.status !== 'POSTED') {
        throw new BadRequestException('Only a posted delivery can be invoiced');
      }

      const lines = [];
      let totalScaled = 0n;
      for (const line of dto.lines) {
        const [deliveryLine] = await tx
          .select()
          .from(deliveryLines)
          .where(
            and(
              eq(deliveryLines.id, line.deliveryLineId),
              eq(deliveryLines.deliveryId, delivery.id),
            ),
          )
          .limit(1);
        if (!deliveryLine) throw new BadRequestException('Delivery line does not belong to the delivery');
        const lineTotal = salesLineTotal(line.quantity, line.unitPrice);
        lines.push({
          deliveryLineId: line.deliveryLineId,
          productId: deliveryLine.productId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          lineTotal,
        });
        totalScaled += BigInt(lineTotal.replace('.', ''));
      }
      if (totalScaled === 0n) throw new BadRequestException('Invoice must have a positive total');
      const total = `${totalScaled / 1000000n}.${(totalScaled % 1000000n).toString().padStart(6, '0')}`;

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

      const number = await nextDocumentNumber(tx, organizationId, 'sales_invoice', 'INV');
      const [invoice] = await tx
        .insert(salesInvoices)
        .values({
          organizationId,
          branchId: actor.branchId,
          number,
          customerId: dto.customerId,
          deliveryId: delivery.id,
          salesOrderId: delivery.salesOrderId,
          invoiceDate: new Date(dto.invoiceDate),
          dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
          total,
          currency,
          baseTotal,
        })
        .returning();
      for (const line of lines) {
        await tx.insert(salesInvoiceLines).values({ invoiceId: invoice.id, ...line });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'sales_invoice.created',
        entityType: 'sales_invoice',
        entityId: invoice.id,
        summary: `Created invoice ${invoice.number}`,
      });
      return invoice;
    });
  }

  post(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [invoice] = await tx
        .select()
        .from(salesInvoices)
        .where(and(eq(salesInvoices.id, id), eq(salesInvoices.organizationId, organizationId)))
        .for('update');
      if (!invoice) throw new NotFoundException('Sales invoice not found');
      if (invoice.status === 'POSTED') return invoice;
      if (invoice.status !== 'DRAFT') throw new BadRequestException('Only a draft invoice can be posted');

      const accountMap = await financeAccountMap(tx, organizationId);
      if (!accountMap.ar || !accountMap.revenue) {
        throw new BadRequestException('AR and revenue accounts must be configured');
      }
      const journal = await this.journals.createInTx(
        tx,
        organizationId,
        {
          postingDate: new Date(invoice.invoiceDate).toISOString().slice(0, 10),
          description: `Sales invoice ${invoice.number}`,
          sourceType: 'sales_invoice',
          sourceId: invoice.id,
          lines: [
            { accountId: accountMap.ar, debit: invoice.total, credit: '0' },
            { accountId: accountMap.revenue, debit: '0', credit: invoice.total },
          ],
        },
        actor,
      );
      await this.journals.postInTx(tx, organizationId, journal.id, actor);
      const [posted] = await tx
        .update(salesInvoices)
        .set({ status: 'POSTED', journalId: journal.id, updatedAt: new Date() })
        .where(eq(salesInvoices.id, id))
        .returning();
      return posted;
    });
  }
}
