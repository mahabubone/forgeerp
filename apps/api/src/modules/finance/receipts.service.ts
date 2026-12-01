import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  accounts,
  auditLogs,
  customerReceipts,
  customers,
  receiptAllocations,
  salesInvoices,
} from '../../db/schema';
import type { RequestUser } from '../../common/context';
import { addQuantities, subtractQuantities } from '../inventory/inventory-math';
import { nextDocumentNumber } from '../procurement/numbering';
import { financeAccountMap, type FinanceTransaction } from './account-map';
import { resolveBaseAmount } from './currency';
import { allocatePayment } from './finance-math';
import { AuditService } from '../access/audit.service';
import { JournalsService } from './journals.service';
import { CreateReceiptDto } from './dto';

@Injectable()
export class ReceiptsService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(AuditService) _audit: AuditService,
    @Inject(JournalsService) private readonly journals: JournalsService,
  ) {}

  list(organizationId: string, status?: string) {
    return this.db
      .select()
      .from(customerReceipts)
      .where(
        status
          ? and(eq(customerReceipts.organizationId, organizationId), eq(customerReceipts.status, status))
          : eq(customerReceipts.organizationId, organizationId),
      );
  }

  async get(organizationId: string, id: string) {
    const [receipt] = await this.db
      .select()
      .from(customerReceipts)
      .where(and(eq(customerReceipts.id, id), eq(customerReceipts.organizationId, organizationId)))
      .limit(1);
    if (!receipt) throw new NotFoundException('Customer receipt not found');
    const allocations = await this.db
      .select()
      .from(receiptAllocations)
      .where(eq(receiptAllocations.receiptId, id));
    return { ...receipt, allocations };
  }

  create(organizationId: string, dto: CreateReceiptDto, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const [customer] = await tx
        .select()
        .from(customers)
        .where(and(eq(customers.id, dto.customerId), eq(customers.organizationId, organizationId)))
        .limit(1);
      if (!customer || customer.status !== 'active') {
        throw new BadRequestException('Customer does not exist or is inactive');
      }
      const [cashAccount] = await tx
        .select()
        .from(accounts)
        .where(and(eq(accounts.id, dto.cashAccountId), eq(accounts.organizationId, organizationId)))
        .limit(1);
      if (!cashAccount || cashAccount.status !== 'active') {
        throw new BadRequestException('Cash account does not exist or is inactive');
      }
      if (addQuantities(dto.amount, '0') === '0.000000') {
        throw new BadRequestException('Receipt amount must be positive');
      }

      const eligible = await tx
        .select()
        .from(salesInvoices)
        .where(
          and(
            eq(salesInvoices.organizationId, organizationId),
            eq(salesInvoices.customerId, dto.customerId),
            eq(salesInvoices.status, 'POSTED'),
          ),
        );
      const invoiceOutstanding = new Map<string, string>();
      for (const invoice of eligible) {
        const applied = await tx
          .select({ amount: receiptAllocations.amount })
          .from(receiptAllocations)
          .innerJoin(customerReceipts, eq(receiptAllocations.receiptId, customerReceipts.id))
          .where(
            and(
              eq(customerReceipts.organizationId, organizationId),
              eq(customerReceipts.status, 'POSTED'),
              eq(receiptAllocations.invoiceId, invoice.id),
            ),
          );
        const allocated = applied.reduce((sum, row) => addQuantities(sum, row.amount), '0');
        const outstanding = subtractQuantities(invoice.total, allocated);
        if (outstanding !== '0.000000' && !outstanding.startsWith('-')) {
          invoiceOutstanding.set(invoice.id, outstanding);
        }
      }

      let allocations: Array<{ invoiceId: string; amount: string }> = [];
      let allocatedTotal = '0';
      if (dto.allocations) {
        for (const allocation of dto.allocations) {
          if (!invoiceOutstanding.has(allocation.invoiceId)) {
            throw new BadRequestException('Invoice is not eligible for allocation');
          }
          if (subtractQuantities(invoiceOutstanding.get(allocation.invoiceId)!, allocation.amount).startsWith('-')) {
            throw new BadRequestException('Allocation exceeds the invoice outstanding amount');
          }
          allocations.push({ invoiceId: allocation.invoiceId, amount: allocation.amount });
          allocatedTotal = addQuantities(allocatedTotal, allocation.amount);
        }
      } else {
        const result = allocatePayment(
          dto.amount,
          [...invoiceOutstanding].map(([id, outstanding]) => ({ id, outstanding })),
        );
        allocations = result.allocations.map((allocation) => ({
          invoiceId: allocation.id,
          amount: allocation.amount,
        }));
        allocatedTotal = subtractQuantities(dto.amount, result.unallocated);
      }
      if (subtractQuantities(dto.amount, allocatedTotal).startsWith('-')) {
        throw new BadRequestException('Allocations exceed the receipt amount');
      }

      const { currency, baseAmount, baseCurrency } = await resolveBaseAmount(tx, organizationId, dto.amount, dto.currency);
      if (currency !== baseCurrency && allocations.length > 0) {
        throw new BadRequestException('Foreign-currency receipts must be unallocated');
      }

      const number = await nextDocumentNumber(tx, organizationId, 'customer_receipt', 'RCP');
      const [receipt] = await tx
        .insert(customerReceipts)
        .values({
          organizationId,
          number,
          customerId: dto.customerId,
          receiptDate: new Date(dto.receiptDate),
          amount: dto.amount,
          currency,
          baseAmount,
          cashAccountId: dto.cashAccountId,
          unallocatedAmount: subtractQuantities(dto.amount, allocatedTotal),
        })
        .returning();
      for (const allocation of allocations) {
        await tx.insert(receiptAllocations).values({ receiptId: receipt.id, ...allocation });
      }
      await tx.insert(auditLogs).values({
        organizationId,
        actorId: actor.userId,
        action: 'customer_receipt.created',
        entityType: 'customer_receipt',
        entityId: receipt.id,
        summary: `Created receipt ${receipt.number}`,
      });
      return receipt;
    });
  }

  post(organizationId: string, id: string, actor: RequestUser) {
    return this.db.transaction(async (tx) => {
      const receipt = await this.getInTx(tx, organizationId, id);
      if (receipt.status === 'POSTED') return receipt;
      if (receipt.status !== 'DRAFT') throw new BadRequestException('Only a draft receipt can be posted');
      const accountMap = await financeAccountMap(tx, organizationId);
      if (!accountMap.cash || !accountMap.ar) {
        throw new BadRequestException('Cash and AR accounts must be configured');
      }
      const journal = await this.journals.createInTx(
        tx,
        organizationId,
        {
          postingDate: new Date(receipt.receiptDate).toISOString().slice(0, 10),
          description: `Customer receipt ${receipt.number}`,
          sourceType: 'customer_receipt',
          sourceId: receipt.id,
          lines: [
            { accountId: accountMap.cash, debit: receipt.baseAmount, credit: '0' },
            { accountId: accountMap.ar, debit: '0', credit: receipt.baseAmount },
          ],
        },
        actor,
      );
      await this.journals.postInTx(tx, organizationId, journal.id, actor);
      const [posted] = await tx
        .update(customerReceipts)
        .set({ status: 'POSTED', journalId: journal.id, updatedAt: new Date() })
        .where(eq(customerReceipts.id, id))
        .returning();
      return posted;
    });
  }

  private async getInTx(tx: FinanceTransaction, organizationId: string, id: string) {
    const [receipt] = await tx
      .select()
      .from(customerReceipts)
      .where(and(eq(customerReceipts.id, id), eq(customerReceipts.organizationId, organizationId)))
      .limit(1);
    if (!receipt) throw new NotFoundException('Customer receipt not found');
    return receipt;
  }
}
