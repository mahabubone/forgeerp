import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { DRIZZLE } from '../../db/database.module';
import type { Database } from '../../db/client';
import {
  customerReceipts,
  purchaseOrders,
  purchaseRequisitions,
  products,
  receiptAllocations,
  salesInvoices,
  salesOrders,
  stockBalances,
  supplierBills,
  supplierPayments,
  supplierPaymentAllocations,
  workOrders,
} from '../../db/schema';
import { addQuantities, availableQuantity, subtractQuantities } from '../inventory/inventory-math';
import { inventoryValue } from '../finance/finance-math';

export interface Kpi {
  key: string;
  label: string;
  value: string;
  period: string;
  scope: string;
  link: string;
  empty: boolean;
}

@Injectable()
export class DashboardService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async overview(organizationId: string, fromDate?: string, toDate?: string) {
    const period = `${fromDate ?? 'all'} .. ${toDate ?? 'all'}`;
    const scope = `organization ${organizationId}`;
    const from = fromDate ? new Date(fromDate) : undefined;
    const to = toDate ? new Date(toDate) : undefined;
    const inRange = (value: Date) => (!from || value >= from) && (!to || value <= to);

    const invoices = await this.db
      .select()
      .from(salesInvoices)
      .where(eq(salesInvoices.organizationId, organizationId));
    const receipts = await this.db
      .select()
      .from(customerReceipts)
      .where(
        and(
          eq(customerReceipts.organizationId, organizationId),
          eq(customerReceipts.status, 'POSTED'),
        ),
      );
    const filteredReceipts = receipts.filter((receipt) => inRange(new Date(receipt.receiptDate)));
    const receiptIds = filteredReceipts.map((receipt) => receipt.id);
    const appliedToInvoices = receiptIds.length
      ? await this.db
          .select()
          .from(receiptAllocations)
          .where(inArray(receiptAllocations.receiptId, receiptIds))
      : [];

    const bills = await this.db
      .select()
      .from(supplierBills)
      .where(
        and(eq(supplierBills.organizationId, organizationId), eq(supplierBills.status, 'POSTED')),
      );
    const payments = await this.db
      .select()
      .from(supplierPayments)
      .where(
        and(eq(supplierPayments.organizationId, organizationId), eq(supplierPayments.status, 'POSTED')),
      );
    const filteredPayments = payments.filter((payment) => inRange(new Date(payment.paymentDate)));
    const paymentIds = filteredPayments.map((payment) => payment.id);
    const appliedToBills = paymentIds.length
      ? await this.db
          .select()
          .from(supplierPaymentAllocations)
          .where(inArray(supplierPaymentAllocations.paymentId, paymentIds))
      : [];

    const balances = await this.db
      .select()
      .from(stockBalances)
      .where(eq(stockBalances.organizationId, organizationId));
    let inventoryTotal = '0';
    for (const balance of balances.filter((entry) => inRange(new Date(entry.createdAt)))) {
      inventoryTotal = addQuantities(inventoryTotal, inventoryValue(balance.onHand, balance.averageCost));
    }

    const openSales = (await this.db
      .select({ id: salesOrders.id, orderDate: salesOrders.orderDate })
      .from(salesOrders)
      .where(eq(salesOrders.organizationId, organizationId))).filter((row) => inRange(new Date(row.orderDate)));
    const openPurchase = (await this.db
      .select({ id: purchaseOrders.id, orderDate: purchaseOrders.orderDate })
      .from(purchaseOrders)
      .where(eq(purchaseOrders.organizationId, organizationId))).filter((row) => inRange(new Date(row.orderDate)));
    const activeWork = (await this.db
      .select({ id: workOrders.id, createdAt: workOrders.createdAt })
      .from(workOrders)
      .where(eq(workOrders.organizationId, organizationId))).filter((row) => inRange(new Date(row.createdAt)));
    const pending = (await this.db
      .select({ id: purchaseRequisitions.id, createdAt: purchaseRequisitions.createdAt })
      .from(purchaseRequisitions)
      .where(eq(purchaseRequisitions.status, 'SUBMITTED'))).filter((row) => inRange(new Date(row.createdAt)));

    let salesValue = '0';
    let receivables = '0';
    for (const invoice of invoices.filter((invoice) => invoice.status === 'POSTED' && inRange(new Date(invoice.invoiceDate)))) {
      salesValue = addQuantities(salesValue, invoice.total);
      const applied = appliedToInvoices
        .filter((allocation) => allocation.invoiceId === invoice.id)
        .reduce((sum, allocation) => addQuantities(sum, allocation.amount), '0');
      receivables = addQuantities(receivables, subtractQuantities(invoice.total, applied));
    }
    let purchaseValue = '0';
    let payables = '0';
    for (const bill of bills.filter((bill) => inRange(new Date(bill.billDate)))) {
      purchaseValue = addQuantities(purchaseValue, bill.total);
      const applied = appliedToBills
        .filter((allocation) => allocation.billId === bill.id)
        .reduce((sum, allocation) => addQuantities(sum, allocation.amount), '0');
      payables = addQuantities(payables, subtractQuantities(bill.total, applied));
    }

    let lowStock = 0;
    const trackedProducts = await this.db
      .select()
      .from(products)
      .where(eq(products.organizationId, organizationId));
    for (const product of trackedProducts.filter((product) => inRange(new Date(product.createdAt)))) {
      if (!product.reorderPoint) continue;
      const balance = balances.find((entry) => entry.productId === product.id);
      const available = balance ? availableQuantity(balance.onHand, balance.reserved) : '0';
      if (subtractQuantities(product.reorderPoint, available).startsWith('-') === false && available !== product.reorderPoint) {
        lowStock += 1;
      }
    }

    const values: Array<Omit<Kpi, 'period' | 'scope' | 'empty'>> = [
      { key: 'sales_value', label: 'Sales value', value: salesValue, link: '/api/v1/reports/sales' },
      { key: 'purchase_value', label: 'Purchase value', value: purchaseValue, link: '/api/v1/reports/procurement' },
      { key: 'receivables', label: 'Outstanding receivables', value: receivables, link: '/api/v1/receivables' },
      { key: 'payables', label: 'Outstanding payables', value: payables, link: '/api/v1/payables' },
      { key: 'inventory_valuation', label: 'Inventory valuation', value: inventoryTotal, link: '/api/v1/reports/inventory-valuation' },
      { key: 'open_sales_orders', label: 'Open sales orders', value: String(openSales.length), link: '/api/v1/sales-orders' },
      { key: 'open_purchase_orders', label: 'Open purchase orders', value: String(openPurchase.length), link: '/api/v1/purchase-orders' },
      { key: 'active_work_orders', label: 'Active work orders', value: String(activeWork.length), link: '/api/v1/work-orders' },
      { key: 'low_stock', label: 'Low-stock items', value: String(lowStock), link: '/api/v1/stock' },
      { key: 'pending_approvals', label: 'Pending approvals', value: String(pending.length), link: '/api/v1/purchase-requisitions' },
    ];
    return {
      period,
      scope,
      kpis: values.map((kpi) => ({
        ...kpi,
        period,
        scope,
        empty: kpi.value === '0.000000' || kpi.value === '0',
      })),
    };
  }

  async exceptions(organizationId: string) {
    const salesAwaiting = await this.db
      .select()
      .from(salesOrders)
      .where(and(eq(salesOrders.organizationId, organizationId), eq(salesOrders.status, 'SUBMITTED')));
    const requisitionsAwaiting = await this.db
      .select()
      .from(purchaseRequisitions)
      .where(and(eq(purchaseRequisitions.organizationId, organizationId), eq(purchaseRequisitions.status, 'SUBMITTED')));
    const unposted = await this.db.execute(sql`
      select id, number, posting_date from journals
      where organization_id = ${organizationId} and status = 'DRAFT'
      limit 100
    `);
    return {
      salesAwaitingApproval: salesAwaiting,
      requisitionsAwaitingApproval: requisitionsAwaiting,
      unpostedJournals: unposted,
    };
  }
}
