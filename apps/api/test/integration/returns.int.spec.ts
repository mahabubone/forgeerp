import { beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { db } from '../../src/db/client';
import {
  creditNotes,
  creditNoteLines,
  customers,
  journalLines,
  journals,
  products,
  suppliers,
  units,
  users,
} from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { WarehousesService } from '../../src/modules/inventory/warehouses.service';
import { StockService } from '../../src/modules/inventory/stock.service';
import { SalesOrdersService } from '../../src/modules/sales/sales-orders.service';
import { DeliveriesService } from '../../src/modules/sales/deliveries.service';
import { SalesReturnsService } from '../../src/modules/sales/sales-returns.service';
import { AccountsService } from '../../src/modules/finance/accounts.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { PurchaseOrdersService } from '../../src/modules/procurement/purchase-orders.service';
import { GoodsReceiptsService } from '../../src/modules/procurement/goods-receipts.service';
import { SupplierReturnsService } from '../../src/modules/procurement/supplier-returns.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const warehouseService = new WarehousesService(db, audit);
const stockService = new StockService(db, audit);
const accountsService = new AccountsService(db, audit);
const journalsService = new JournalsService(db, audit);
const orders = new SalesOrdersService(db, audit, stockService);
const deliveries = new DeliveriesService(db, audit, stockService, orders);
const salesReturns = new SalesReturnsService(db, audit, stockService, journalsService);
const purchaseOrders = new PurchaseOrdersService(db, audit);
const goodsReceipts = new GoodsReceiptsService(db, audit, stockService, purchaseOrders);
const supplierReturns = new SupplierReturnsService(db, audit, stockService);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'returns@tenant.test', passwordHash: 'test', fullName: 'Operator' })
    .returning();
  const org = await orgService.create(
    { name: 'Returns Org', businessIdentifier: 'RETURNS-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, [
    'finance.view', 'finance.post', 'finance.manage',
    'sales.view', 'sales.create', 'sales.approve', 'inventory.view', 'inventory.issue', 'inventory.receive',
    'procurement.view', 'procurement.create', 'procurement.approve',
  ]);
  const period = await accountsService.createPeriod(org.id, {
    code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30',
  }, actor);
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
    organizationId: org.id, sku: 'RET-DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id,
  }).returning();
  const [customer] = await db.insert(customers).values({ organizationId: org.id, code: 'CUST', name: 'Customer' }).returning();
  const [supplier] = await db.insert(suppliers).values({ organizationId: org.id, code: 'SUP', name: 'Supplier' }).returning();
  return { org, actor, period, accountMap, warehouse, unit, product, customer, supplier };
}

describe('customer returns and credit notes (integration)', () => {
  beforeEach(resetDatabase);

  it('returns stock to the warehouse and posts a balanced credit note reducing AR', async () => {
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

    const before = await stockService.listBalances(ctx.org.id, { productId: ctx.product.id, warehouseId: ctx.warehouse.id });

    const created = await salesReturns.create(ctx.org.id, {
      customerId: ctx.customer.id,
      warehouseId: ctx.warehouse.id,
      deliveryId: delivery.id,
      returnDate: '2026-11-30',
      reason: 'Customer damaged goods',
      lines: [{ productId: ctx.product.id, quantity: '2', unitPrice: '150' }],
    }, ctx.actor);
    const posted = await salesReturns.post(ctx.org.id, created.id, ctx.actor);
    expect(posted.status).toBe('POSTED');
    expect(posted.creditNoteId).toBeTruthy();

    const after = await stockService.listBalances(ctx.org.id, { productId: ctx.product.id, warehouseId: ctx.warehouse.id });
    expect(after[0].onHand).toBe('8.000000');

    const [creditNote] = await db.select().from(creditNotes);
    expect(creditNote.total).toBe('300.000000');
    const creditLines = await db.select().from(creditNoteLines);
    expect(creditLines).toHaveLength(1);

    const journalRows = await db.select().from(journals);
    const creditJournal = journalRows.find((j) => j.sourceType === 'credit_note' && j.sourceId === creditNote.id);
    expect(creditJournal!.status).toBe('POSTED');
    const lines = await db.select().from(journalLines);
    const cjLines = lines.filter((l) => l.journalId === creditJournal!.id);
    const revenueLine = cjLines.find((l) => l.accountId === ctx.accountMap.REV);
    const arLine = cjLines.find((l) => l.accountId === ctx.accountMap.AR);
    expect(revenueLine!.debit).toBe('300.000000');
    expect(arLine!.credit).toBe('300.000000');

    expect(before[0].onHand).toBe('6.000000');
    void postedDelivery;
  });

  it('rejects a return that exceeds the delivered quantity', async () => {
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
    await expect(
      salesReturns.create(ctx.org.id, {
        customerId: ctx.customer.id,
        warehouseId: ctx.warehouse.id,
        deliveryId: delivery.id,
        returnDate: '2026-11-30',
        reason: 'Too many',
        lines: [{ productId: ctx.product.id, quantity: '6', unitPrice: '150' }],
      }, ctx.actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('supplier returns (integration)', () => {
  beforeEach(resetDatabase);

  it('removes received stock and records a supplier_return movement', async () => {
    const ctx = await seed();
    const order = await purchaseOrders.create(ctx.org.id, {
      supplierId: ctx.supplier.id,
      warehouseId: ctx.warehouse.id,
      orderDate: '2026-11-30',
      expectedDate: '2026-12-05',
      lines: [{ productId: ctx.product.id, quantity: '10', unitId: ctx.unit.id, unitPrice: '100' }],
    }, ctx.actor);
    await purchaseOrders.submit(ctx.org.id, order.id, ctx.actor);
    await purchaseOrders.approve(ctx.org.id, order.id, ctx.actor);
    const detail = await purchaseOrders.get(ctx.org.id, order.id);
    const receipt = await goodsReceipts.create(ctx.org.id, {
      warehouseId: ctx.warehouse.id,
      receiptDate: '2026-11-30',
      sourceType: 'purchase_order',
      purchaseOrderId: order.id,
      lines: [{ purchaseOrderLineId: detail.lines[0].id, productId: ctx.product.id, receivedQuantity: '10', acceptedQuantity: '10', rejectedQuantity: '0', unitCost: '100' }],
    }, ctx.actor);
    await goodsReceipts.post(ctx.org.id, receipt.id, ctx.actor);

    const created = await supplierReturns.create(ctx.org.id, {
      supplierId: ctx.supplier.id,
      warehouseId: ctx.warehouse.id,
      receiptId: receipt.id,
      returnDate: '2026-11-30',
      reason: 'Defective units',
      lines: [{ productId: ctx.product.id, quantity: '3' }],
    }, ctx.actor);
    const posted = await supplierReturns.post(ctx.org.id, created.id, ctx.actor);
    expect(posted.status).toBe('POSTED');

    const balance = await stockService.listBalances(ctx.org.id, { productId: ctx.product.id, warehouseId: ctx.warehouse.id });
    expect(balance[0].onHand).toBe('7.000000');

    const { stockMovements } = await import('../../src/db/schema');
    const movements = await db.select().from(stockMovements);
    expect(movements.some((m) => m.movementType === 'supplier_return')).toBe(true);
  });

  it('rejects a supplier return beyond the received quantity', async () => {
    const ctx = await seed();
    const order = await purchaseOrders.create(ctx.org.id, {
      supplierId: ctx.supplier.id,
      warehouseId: ctx.warehouse.id,
      orderDate: '2026-11-30',
      lines: [{ productId: ctx.product.id, quantity: '10', unitId: ctx.unit.id, unitPrice: '100' }],
    }, ctx.actor);
    await purchaseOrders.submit(ctx.org.id, order.id, ctx.actor);
    await purchaseOrders.approve(ctx.org.id, order.id, ctx.actor);
    const detail = await purchaseOrders.get(ctx.org.id, order.id);
    const receipt = await goodsReceipts.create(ctx.org.id, {
      warehouseId: ctx.warehouse.id,
      receiptDate: '2026-11-30',
      sourceType: 'purchase_order',
      purchaseOrderId: order.id,
      lines: [{ purchaseOrderLineId: detail.lines[0].id, productId: ctx.product.id, receivedQuantity: '5', acceptedQuantity: '5', rejectedQuantity: '0', unitCost: '100' }],
    }, ctx.actor);
    await expect(
      supplierReturns.create(ctx.org.id, {
        supplierId: ctx.supplier.id,
        warehouseId: ctx.warehouse.id,
        receiptId: receipt.id,
        returnDate: '2026-11-30',
        reason: 'Too many',
        lines: [{ productId: ctx.product.id, quantity: '6' }],
      }, ctx.actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});