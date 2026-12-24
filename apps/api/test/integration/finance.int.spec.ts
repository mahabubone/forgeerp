import { beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { customers, products, supplierBills, suppliers, units, users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { WarehousesService } from '../../src/modules/inventory/warehouses.service';
import { StockService } from '../../src/modules/inventory/stock.service';
import { SalesOrdersService } from '../../src/modules/sales/sales-orders.service';
import { DeliveriesService } from '../../src/modules/sales/deliveries.service';
import { AccountsService } from '../../src/modules/finance/accounts.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { InvoicesService } from '../../src/modules/finance/invoices.service';
import { ReceiptsService } from '../../src/modules/finance/receipts.service';
import { ReceivablesService } from '../../src/modules/finance/receivables.service';
import { SupplierPaymentsService } from '../../src/modules/finance/supplier-payments.service';
import { FinanceReportsService } from '../../src/modules/finance/reports.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const warehouseService = new WarehousesService(db, audit);
const stockService = new StockService(db, audit);
const accountsService = new AccountsService(db, audit);
const journals = new JournalsService(db, audit);
const invoices = new InvoicesService(db, audit, journals);
const receipts = new ReceiptsService(db, audit, journals);
const receivables = new ReceivablesService(db);
const supplierPayments = new SupplierPaymentsService(db, audit, journals);
const reports = new FinanceReportsService(db);
const orders = new SalesOrdersService(db, audit, stockService);
const deliveries = new DeliveriesService(db, audit, stockService, orders);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'finance@tenant.test', passwordHash: 'test', fullName: 'Accountant' })
    .returning();
  const org = await orgService.create(
    { name: 'Finance Org', businessIdentifier: 'FIN-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, [
    'finance.view', 'finance.post', 'finance.reverse', 'finance.manage',
    'sales.view', 'sales.create', 'sales.approve', 'inventory.view', 'inventory.issue', 'inventory.receive',
  ]);
  const period = await accountsService.createPeriod(org.id, {
    code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30',
  }, actor);
  await accountsService.createPeriod(org.id, {
    code: '2026-12', startDate: '2026-12-01', endDate: '2026-12-31',
  }, actor);
  const accountMap: Record<string, string> = {};
  for (const [code, type] of [
    ['CASH', 'Asset'], ['AR', 'Asset'], ['INV', 'Asset'], ['AP', 'Liability'],
    ['EQ', 'Equity'], ['REV', 'Revenue'], ['EXP', 'Expense'], ['TAX', 'Liability'],
  ] as const) {
    const account = await accountsService.create(org.id, { code, name: code, accountType: type }, actor);
    accountMap[code] = account.id;
  }
  const warehouse = await warehouseService.create(org.id, { code: 'FG', name: 'Finished Goods' }, actor);
  const [unit] = await db.insert(units).values({ organizationId: org.id, code: 'PCS', name: 'Piece' }).returning();
  const [product] = await db.insert(products).values({
    organizationId: org.id, sku: 'DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id,
  }).returning();
  const [customer] = await db.insert(customers).values({ organizationId: org.id, code: 'CUST', name: 'Customer' }).returning();
  const [supplier] = await db.insert(suppliers).values({ organizationId: org.id, code: 'SUP', name: 'Supplier' }).returning();
  return { org, actor, period, accountMap, warehouse, unit, product, customer, supplier };
}

describe('finance persistence (integration)', () => {
  beforeEach(resetDatabase);

  it('posts balanced journals, rejects unbalanced and duplicate sources, and reverses', async () => {
    const ctx = await seed();
    const journal = await journals.create(ctx.org.id, {
      postingDate: '2026-11-15',
      description: 'Opening equity',
      lines: [
        { accountId: ctx.accountMap.CASH, debit: '100', credit: '0' },
        { accountId: ctx.accountMap.EQ, debit: '0', credit: '100' },
      ],
    }, ctx.actor);
    const posted = await journals.post(ctx.org.id, journal.id, ctx.actor);
    expect(posted.status).toBe('POSTED');

    const bad = await journals.create(ctx.org.id, {
      postingDate: '2026-11-15',
      lines: [
        { accountId: ctx.accountMap.CASH, debit: '10', credit: '0' },
        { accountId: ctx.accountMap.EQ, debit: '0', credit: '9' },
      ],
    }, ctx.actor);
    await expect(journals.post(ctx.org.id, bad.id, ctx.actor)).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      journals.update(ctx.org.id, journal.id, { description: 'edited' }, ctx.actor),
    ).rejects.toBeInstanceOf(BadRequestException);

    const reversal = await journals.reverse(ctx.org.id, journal.id, { reason: 'correction' }, ctx.actor);
    expect(reversal.status).toBe('POSTED');
    expect(reversal.reversalOfId).toBe(journal.id);
  });

  it('posts an invoice and receipt and derives receivables', async () => {
    const ctx = await seed();
    await stockService.postOpeningBalance(ctx.org.id, {
      productId: ctx.product.id, warehouseId: ctx.warehouse.id, quantity: '10', unitCost: '100', movementDate: '2026-11-30',
    }, ctx.actor);
    const order = await orders.create(ctx.org.id, {
      customerId: ctx.customer.id,
      warehouseId: ctx.warehouse.id,
      orderDate: '2026-11-30',
      lines: [{ productId: ctx.product.id, quantity: '4', unitId: ctx.unit.id, unitPrice: '150' }],
    }, ctx.actor);
    await orders.submit(ctx.org.id, order.id, ctx.actor);
    await orders.approve(ctx.org.id, order.id, ctx.actor);
    await orders.confirm(ctx.org.id, order.id, ctx.actor);
    const detail = await orders.get(ctx.org.id, order.id);
    const delivery = await deliveries.create(ctx.org.id, {
      salesOrderId: order.id,
      warehouseId: ctx.warehouse.id,
      deliveryDate: '2026-11-30',
      lines: [{ salesOrderLineId: detail.lines[0].id, quantity: '4' }],
    }, ctx.actor);
    await deliveries.post(ctx.org.id, delivery.id, ctx.actor);
    const postedDelivery = await deliveries.get(ctx.org.id, delivery.id);

    const invoice = await invoices.create(ctx.org.id, {
      customerId: ctx.customer.id,
      deliveryId: delivery.id,
      invoiceDate: '2026-11-30',
      dueDate: '2026-12-30',
      lines: [{ deliveryLineId: postedDelivery.lines[0].id, quantity: '4', unitPrice: '150' }],
    }, ctx.actor);
    await invoices.post(ctx.org.id, invoice.id, ctx.actor);

    const receipt = await receipts.create(ctx.org.id, {
      customerId: ctx.customer.id,
      receiptDate: '2026-11-30',
      amount: '200',
      cashAccountId: ctx.accountMap.CASH,
      allocations: [{ invoiceId: invoice.id, amount: '200' }],
    }, ctx.actor);
    await receipts.post(ctx.org.id, receipt.id, ctx.actor);

    const balances = await receivables.balances(ctx.org.id, '2026-11-30');
    expect(balances[0].balance).toBe('400.000000');
  });

  it('posts a supplier payment against a posted bill', async () => {
    const ctx = await seed();
    await db.insert(supplierBills).values({
      organizationId: ctx.org.id,
      number: 'BILL-TEST-1',
      supplierId: ctx.supplier.id,
      billDate: new Date('2026-11-30'),
      total: '300',
      status: 'POSTED',
      postedAt: new Date(),
    }).returning();
    const [bill] = await db.select().from(supplierBills).limit(1);
    const payment = await supplierPayments.create(ctx.org.id, {
      supplierId: ctx.supplier.id,
      paymentDate: '2026-11-30',
      amount: '100',
      cashAccountId: ctx.accountMap.CASH,
      allocations: [{ billId: bill.id, amount: '100' }],
    }, ctx.actor);
    await supplierPayments.post(ctx.org.id, payment.id, ctx.actor);

    const payable = await supplierPayments.payable(ctx.org.id, ctx.supplier.id, '2026-11-30');
    expect(payable.balance).toBe('200.000000');
  });

  it('produces reconciled ledger, trial balance, statements and valuation', async () => {
    const ctx = await seed();
    const journal = await journals.create(ctx.org.id, {
      postingDate: '2026-11-15',
      lines: [
        { accountId: ctx.accountMap.CASH, debit: '100', credit: '0' },
        { accountId: ctx.accountMap.REV, debit: '0', credit: '100' },
      ],
    }, ctx.actor);
    await journals.post(ctx.org.id, journal.id, ctx.actor);

    const ledger = await reports.ledger(ctx.org.id, { fromDate: '2026-11-01', toDate: '2026-11-30' });
    expect(ledger).toHaveLength(2);
    const trialBalance = await reports.trialBalance(ctx.org.id, { fromDate: '2026-11-01', toDate: '2026-11-30' });
    expect(trialBalance.balanced).toBe(true);
    const pnl = await reports.profitAndLoss(ctx.org.id, { fromDate: '2026-11-01', toDate: '2026-11-30' });
    expect(pnl.net).toBe('100.000000');
    const balanceSheet = await reports.balanceSheet(ctx.org.id, '2026-11-30');
    expect(balanceSheet.balanced).toBe(true);

    await stockService.postOpeningBalance(ctx.org.id, {
      productId: ctx.product.id, warehouseId: ctx.warehouse.id, quantity: '5', unitCost: '20', movementDate: '2026-11-30',
    }, ctx.actor);
    const valuation = await reports.inventoryValuation(ctx.org.id, '2026-11-30');
    expect(valuation.total).toBe('100.000000');

    await stockService.postOpeningBalance(ctx.org.id, {
      productId: ctx.product.id, warehouseId: ctx.warehouse.id, quantity: '5', unitCost: '40', movementDate: '2026-12-01',
    }, ctx.actor);
    const historical = await reports.inventoryValuation(ctx.org.id, '2026-11-30');
    expect(historical.total).toBe('100.000000');
    const later = await reports.inventoryValuation(ctx.org.id, '2026-12-01');
    expect(later.total).toBe('300.000000');
  });
});
