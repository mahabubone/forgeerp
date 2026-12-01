import { beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { customers, products, suppliers, units, users } from '../../src/db/schema';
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
import { SupplierPaymentsService } from '../../src/modules/finance/supplier-payments.service';
import { ExchangeRatesService } from '../../src/modules/finance/exchange-rates.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const warehouseService = new WarehousesService(db, audit);
const stockService = new StockService(db, audit);
const accountsService = new AccountsService(db, audit);
const journals = new JournalsService(db, audit);
const orders = new SalesOrdersService(db, audit, stockService);
const deliveries = new DeliveriesService(db, audit, stockService, orders);
const invoices = new InvoicesService(db, audit, journals);
const receipts = new ReceiptsService(db, audit, journals);
const supplierPayments = new SupplierPaymentsService(db, audit, journals);
const rates = new ExchangeRatesService(db, audit);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'fx@tenant.test', passwordHash: 'test', fullName: 'Accountant' })
    .returning();
  const org = await orgService.create(
    { name: 'FX Org', businessIdentifier: 'FX-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, [
    'finance.view', 'finance.post', 'finance.manage', 'org.manage',
    'sales.view', 'sales.create', 'sales.approve', 'inventory.view', 'inventory.issue', 'inventory.receive',
  ]);
  await accountsService.createPeriod(org.id, { code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30' }, actor);
  const accountMap: Record<string, string> = {};
  for (const [code, type] of [
    ['CASH', 'Asset'], ['AR', 'Asset'], ['INV', 'Asset'], ['AP', 'Liability'],
    ['EQ', 'Equity'], ['REV', 'Revenue'], ['EXP', 'Expense'], ['TAX', 'Liability'],
  ] as const) {
    const account = await accountsService.create(org.id, { code, name: code, accountType: type }, actor);
    accountMap[code] = account.id;
  }
  const warehouse = await warehouseService.create(org.id, { code: 'WH', name: 'Main' }, actor);
  const [unit] = await db.insert(units).values({ organizationId: org.id, code: 'PCS', name: 'Piece' }).returning();
  const [product] = await db.insert(products).values({
    organizationId: org.id, sku: 'FX-DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id,
  }).returning();
  const [customer] = await db.insert(customers).values({ organizationId: org.id, code: 'CUST', name: 'Customer' }).returning();
  const [supplier] = await db.insert(suppliers).values({ organizationId: org.id, code: 'SUP', name: 'Supplier' }).returning();
  return { org, actor, accountMap, warehouse, unit, product, customer, supplier };
}

async function postedDelivery(ctx: Awaited<ReturnType<typeof seed>>) {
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
  return deliveries.get(ctx.org.id, delivery.id);
}

describe('multi-currency (integration)', () => {
  beforeEach(resetDatabase);

  it('stores a base-currency equivalent for a foreign-currency invoice', async () => {
    const ctx = await seed();
    await stockService.postOpeningBalance(ctx.org.id, {
      productId: ctx.product.id, warehouseId: ctx.warehouse.id, quantity: '10', unitCost: '100', movementDate: '2026-11-30',
    }, ctx.actor);
    const delivery = await postedDelivery(ctx);
    await rates.create(ctx.org.id, {
      fromCurrency: 'usd', toCurrency: 'bdt', rate: '2', effectiveDate: '2026-11-01',
    }, ctx.actor);

    const invoice = await invoices.create(ctx.org.id, {
      customerId: ctx.customer.id,
      deliveryId: delivery.id,
      invoiceDate: '2026-11-30',
      currency: 'USD',
      lines: [{ deliveryLineId: delivery.lines[0].id, quantity: '4', unitPrice: '150' }],
    }, ctx.actor);

    expect(invoice.currency).toBe('USD');
    expect(invoice.total).toBe('600.000000');
    expect(invoice.baseTotal).toBe('1200.000000');
  });

  it('rejects a foreign-currency invoice without an active rate', async () => {
    const ctx = await seed();
    await stockService.postOpeningBalance(ctx.org.id, {
      productId: ctx.product.id, warehouseId: ctx.warehouse.id, quantity: '10', unitCost: '100', movementDate: '2026-11-30',
    }, ctx.actor);
    const delivery = await postedDelivery(ctx);
    await expect(
      invoices.create(ctx.org.id, {
        customerId: ctx.customer.id,
        deliveryId: delivery.id,
        invoiceDate: '2026-11-30',
        currency: 'USD',
        lines: [{ deliveryLineId: delivery.lines[0].id, quantity: '4', unitPrice: '150' }],
      }, ctx.actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('stores a base-currency equivalent for a foreign-currency sales order', async () => {
    const ctx = await seed();
    await rates.create(ctx.org.id, {
      fromCurrency: 'usd', toCurrency: 'bdt', rate: '2', effectiveDate: '2026-11-01',
    }, ctx.actor);
    const order = await orders.create(ctx.org.id, {
      customerId: ctx.customer.id,
      warehouseId: ctx.warehouse.id,
      orderDate: '2026-11-30',
      currency: 'USD',
      lines: [{ productId: ctx.product.id, quantity: '4', unitId: ctx.unit.id, unitPrice: '150' }],
    }, ctx.actor);
    expect(order.currency).toBe('USD');
    expect(order.baseTotal).toBe('1200.000000');
  });

  it('posts a foreign-currency unallocated receipt at its base amount', async () => {
    const ctx = await seed();
    await rates.create(ctx.org.id, {
      fromCurrency: 'usd', toCurrency: 'bdt', rate: '2', effectiveDate: '2026-11-01',
    }, ctx.actor);
    const created = await receipts.create(ctx.org.id, {
      customerId: ctx.customer.id,
      receiptDate: '2026-11-30',
      amount: '100',
      currency: 'USD',
      cashAccountId: ctx.accountMap.CASH,
    }, ctx.actor);
    expect(created.currency).toBe('USD');
    expect(created.baseAmount).toBe('200.000000');

    const posted = await receipts.post(ctx.org.id, created.id, ctx.actor);
    expect(posted.status).toBe('POSTED');
    const { journals: journalRows, journalLines } = await import('../../src/db/schema');
    const rows = await db.select().from(journalRows);
    const receiptJournal = rows.find((j) => j.sourceType === 'customer_receipt' && j.sourceId === created.id);
    const lines = await db.select().from(journalLines);
    const cashLine = lines.find((l) => l.journalId === receiptJournal!.id && l.accountId === ctx.accountMap.CASH);
    expect(cashLine!.debit).toBe('200.000000');
  });

  it('rejects a foreign-currency receipt with allocations', async () => {
    const ctx = await seed();
    await rates.create(ctx.org.id, {
      fromCurrency: 'usd', toCurrency: 'bdt', rate: '2', effectiveDate: '2026-11-01',
    }, ctx.actor);
    await expect(
      receipts.create(ctx.org.id, {
        customerId: ctx.customer.id,
        receiptDate: '2026-11-30',
        amount: '100',
        currency: 'USD',
        cashAccountId: ctx.accountMap.CASH,
        allocations: [{ invoiceId: '00000000-0000-4000-8000-000000000000', amount: '100' }],
      }, ctx.actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('posts a foreign-currency unallocated supplier payment at its base amount', async () => {
    const ctx = await seed();
    await rates.create(ctx.org.id, {
      fromCurrency: 'usd', toCurrency: 'bdt', rate: '2', effectiveDate: '2026-11-01',
    }, ctx.actor);
    const created = await supplierPayments.create(ctx.org.id, {
      supplierId: ctx.supplier.id,
      paymentDate: '2026-11-30',
      amount: '50',
      currency: 'USD',
      cashAccountId: ctx.accountMap.CASH,
    }, ctx.actor);
    expect(created.baseAmount).toBe('100.000000');
    const posted = await supplierPayments.post(ctx.org.id, created.id, ctx.actor);
    expect(posted.status).toBe('POSTED');
  });
});