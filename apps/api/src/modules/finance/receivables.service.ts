import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, lte } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import { customerReceipts, receiptAllocations, salesInvoices } from '../../db/schema';
import { addQuantities, subtractQuantities } from '../inventory/inventory-math';
import { agingBucket } from './finance-math';

@Injectable()
export class ReceivablesService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async balances(organizationId: string, asOf?: string) {
    const asOfDate = asOf ? new Date(asOf) : new Date();
    const invoices = await this.db
      .select()
      .from(salesInvoices)
      .where(
        and(
          eq(salesInvoices.organizationId, organizationId),
          eq(salesInvoices.status, 'POSTED'),
          lte(salesInvoices.invoiceDate, asOfDate),
        ),
      );
    const receipts = await this.db
      .select()
      .from(customerReceipts)
      .where(
        and(
          eq(customerReceipts.organizationId, organizationId),
          eq(customerReceipts.status, 'POSTED'),
          lte(customerReceipts.receiptDate, asOfDate),
        ),
      );
    const receiptIds = receipts.map((receipt) => receipt.id);
    const allocations = receiptIds.length
      ? await this.db
          .select()
          .from(receiptAllocations)
          .where(inArray(receiptAllocations.receiptId, receiptIds))
      : [];

    const totalByCustomer = new Map<string, string>();
    for (const invoice of invoices) {
      totalByCustomer.set(
        invoice.customerId,
        addQuantities(totalByCustomer.get(invoice.customerId) ?? '0', invoice.total),
      );
    }
    for (const allocation of allocations) {
      const invoice = invoices.find((item) => item.id === allocation.invoiceId);
      if (!invoice) continue;
      totalByCustomer.set(
        invoice.customerId,
        subtractQuantities(totalByCustomer.get(invoice.customerId) ?? '0', allocation.amount),
      );
    }
    return [...totalByCustomer].map(([customerId, balance]) => ({ customerId, balance }));
  }

  async aging(organizationId: string, asOf?: string) {
    const asOfDate = asOf ? new Date(asOf) : new Date();
    const invoices = await this.db
      .select()
      .from(salesInvoices)
      .where(
        and(
          eq(salesInvoices.organizationId, organizationId),
          eq(salesInvoices.status, 'POSTED'),
          lte(salesInvoices.invoiceDate, asOfDate),
        ),
      );
    const receipts = await this.db
      .select()
      .from(customerReceipts)
      .where(
        and(
          eq(customerReceipts.organizationId, organizationId),
          eq(customerReceipts.status, 'POSTED'),
          lte(customerReceipts.receiptDate, asOfDate),
        ),
      );
    const allocations = [];
    for (const receipt of receipts) {
      const rows = await this.db
        .select()
        .from(receiptAllocations)
        .where(eq(receiptAllocations.receiptId, receipt.id));
      allocations.push(...rows);
    }

    const buckets: Record<string, string> = {
      current: '0.000000',
      '1-30': '0.000000',
      '31-60': '0.000000',
      '61-90': '0.000000',
      '90+': '0.000000',
    };
    for (const invoice of invoices) {
      const applied = allocations
        .filter((allocation) => allocation.invoiceId === invoice.id)
        .reduce((sum, allocation) => addQuantities(sum, allocation.amount), '0');
      const outstanding = subtractQuantities(invoice.total, applied);
      if (outstanding === '0.000000' || outstanding.startsWith('-')) continue;
      const dueDate = invoice.dueDate ?? invoice.invoiceDate;
      const days = Math.floor((asOfDate.getTime() - new Date(dueDate).getTime()) / 86_400_000);
      const bucket = agingBucket(days);
      buckets[bucket] = addQuantities(buckets[bucket], outstanding);
    }
    return { asOf: asOfDate.toISOString(), buckets, total: Object.values(buckets).reduce((sum, value) => addQuantities(sum, value), '0') };
  }

  async customerDetail(organizationId: string, customerId: string) {
    const invoices = await this.db
      .select()
      .from(salesInvoices)
      .where(
        and(
          eq(salesInvoices.organizationId, organizationId),
          eq(salesInvoices.customerId, customerId),
          eq(salesInvoices.status, 'POSTED'),
        ),
      );
    const receipts = await this.db
      .select()
      .from(customerReceipts)
      .where(
        and(
          eq(customerReceipts.organizationId, organizationId),
          eq(customerReceipts.customerId, customerId),
          eq(customerReceipts.status, 'POSTED'),
        ),
      );
    return { customerId, invoices, receipts };
  }
}
