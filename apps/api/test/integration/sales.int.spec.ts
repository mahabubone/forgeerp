import { beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { customers, products, units, users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { WarehousesService } from '../../src/modules/inventory/warehouses.service';
import { StockService } from '../../src/modules/inventory/stock.service';
import { QuotationsService } from '../../src/modules/sales/quotations.service';
import { SalesOrdersService } from '../../src/modules/sales/sales-orders.service';
import { DeliveriesService } from '../../src/modules/sales/deliveries.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const warehouseService = new WarehousesService(db, audit);
const stockService = new StockService(db, audit);
const salesOrders = new SalesOrdersService(db, audit, stockService);
const quotations = new QuotationsService(db, audit, salesOrders);
const deliveries = new DeliveriesService(db, audit, stockService, salesOrders);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'sales@tenant.test', passwordHash: 'test', fullName: 'Sales User' })
    .returning();
  const org = await orgService.create(
    { name: 'Sales Org', businessIdentifier: 'SALES-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, [
    'sales.view', 'sales.create', 'sales.approve',
    'inventory.view', 'inventory.issue', 'inventory.receive',
  ]);
  const warehouse = await warehouseService.create(org.id, { code: 'FG', name: 'Finished Goods' }, actor);
  const [unit] = await db.insert(units).values({ organizationId: org.id, code: 'PCS', name: 'Piece' }).returning();
  const [product] = await db.insert(products).values({
    organizationId: org.id, sku: 'DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id,
  }).returning();
  const [customer] = await db.insert(customers).values({
    organizationId: org.id, code: 'CUST', name: 'Customer One',
  }).returning();
  await stockService.postOpeningBalance(org.id, {
    productId: product.id, warehouseId: warehouse.id, quantity: '10', unitCost: '100', movementDate: '2026-11-30',
  }, actor);
  return { org, actor, warehouse, unit, product, customer };
}

describe('sales persistence (integration)', () => {
  beforeEach(resetDatabase);

  it('converts an approved quotation into an order exactly once', async () => {
    const ctx = await seed();
    const quotation = await quotations.create(ctx.org.id, {
      customerId: ctx.customer.id,
      warehouseId: ctx.warehouse.id,
      quotationDate: '2026-11-30',
      lines: [{ productId: ctx.product.id, quantity: '2', unitId: ctx.unit.id, unitPrice: '150' }],
    }, ctx.actor);
    await quotations.submit(ctx.org.id, quotation.id, ctx.actor);
    await quotations.approve(ctx.org.id, quotation.id, ctx.actor);
    const converted = await quotations.convert(ctx.org.id, quotation.id, ctx.actor);
    expect(converted.status).toBe('CONVERTED');
    expect(converted.salesOrderId).toBeTruthy();

    const order = await salesOrders.get(ctx.org.id, converted.salesOrderId);
    expect(order.lines[0].quantity).toBe('2.000000');
    expect(order.lines[0].unitPrice).toBe('150.000000');

    const again = await quotations.convert(ctx.org.id, quotation.id, ctx.actor);
    expect(again.salesOrderId).toBe(converted.salesOrderId);
  });

  it('reserves stock on confirmation and releases it on cancellation', async () => {
    const ctx = await seed();
    const order = await salesOrders.create(ctx.org.id, {
      customerId: ctx.customer.id,
      warehouseId: ctx.warehouse.id,
      orderDate: '2026-11-30',
      lines: [{ productId: ctx.product.id, quantity: '4', unitId: ctx.unit.id, unitPrice: '100' }],
    }, ctx.actor);
    await salesOrders.submit(ctx.org.id, order.id, ctx.actor);
    await salesOrders.approve(ctx.org.id, order.id, ctx.actor);
    await salesOrders.confirm(ctx.org.id, order.id, ctx.actor);

    let balances = await stockService.listBalances(ctx.org.id, { productId: ctx.product.id });
    expect(balances[0].onHand).toBe('10.000000');
    expect(balances[0].reserved).toBe('4.000000');
    expect(balances[0].available).toBe('6.000000');

    await salesOrders.cancel(ctx.org.id, order.id, { reason: 'customer cancelled' }, ctx.actor);
    balances = await stockService.listBalances(ctx.org.id, { productId: ctx.product.id });
    expect(balances[0].reserved).toBe('0.000000');
    expect(balances[0].available).toBe('10.000000');
  });

  it('rejects confirmation when stock is insufficient', async () => {
    const ctx = await seed();
    const order = await salesOrders.create(ctx.org.id, {
      customerId: ctx.customer.id,
      warehouseId: ctx.warehouse.id,
      orderDate: '2026-11-30',
      lines: [{ productId: ctx.product.id, quantity: '20', unitId: ctx.unit.id, unitPrice: '100' }],
    }, ctx.actor);
    await salesOrders.submit(ctx.org.id, order.id, ctx.actor);
    await salesOrders.approve(ctx.org.id, order.id, ctx.actor);
    await expect(salesOrders.confirm(ctx.org.id, order.id, ctx.actor)).rejects.toBeInstanceOf(BadRequestException);
    expect((await salesOrders.get(ctx.org.id, order.id)).status).toBe('APPROVED');
  });

  it('posts partial and full deliveries and caps over-delivery', async () => {
    const ctx = await seed();
    const order = await salesOrders.create(ctx.org.id, {
      customerId: ctx.customer.id,
      warehouseId: ctx.warehouse.id,
      orderDate: '2026-11-30',
      lines: [{ productId: ctx.product.id, quantity: '10', unitId: ctx.unit.id, unitPrice: '100' }],
    }, ctx.actor);
    await salesOrders.submit(ctx.org.id, order.id, ctx.actor);
    await salesOrders.approve(ctx.org.id, order.id, ctx.actor);
    await salesOrders.confirm(ctx.org.id, order.id, ctx.actor);
    const detail = await salesOrders.get(ctx.org.id, order.id);
    const lineId = detail.lines[0].id;

    const partial = await deliveries.create(ctx.org.id, {
      salesOrderId: order.id,
      warehouseId: ctx.warehouse.id,
      deliveryDate: '2026-11-30',
      lines: [{ salesOrderLineId: lineId, quantity: '4' }],
    }, ctx.actor);
    await deliveries.post(ctx.org.id, partial.id, ctx.actor);

    let balances = await stockService.listBalances(ctx.org.id, { productId: ctx.product.id });
    expect(balances[0].onHand).toBe('6.000000');
    expect(balances[0].reserved).toBe('6.000000');
    expect((await salesOrders.get(ctx.org.id, order.id)).status).toBe('PARTIALLY_FULFILLED');

    await expect(deliveries.create(ctx.org.id, {
      salesOrderId: order.id,
      warehouseId: ctx.warehouse.id,
      deliveryDate: '2026-11-30',
      lines: [{ salesOrderLineId: lineId, quantity: '7' }],
    }, ctx.actor)).rejects.toBeInstanceOf(BadRequestException);

    const full = await deliveries.create(ctx.org.id, {
      salesOrderId: order.id,
      warehouseId: ctx.warehouse.id,
      deliveryDate: '2026-11-30',
      lines: [{ salesOrderLineId: lineId, quantity: '6' }],
    }, ctx.actor);
    await deliveries.post(ctx.org.id, full.id, ctx.actor);

    const completed = await salesOrders.get(ctx.org.id, order.id);
    expect(completed.status).toBe('FULFILLED');
    expect(completed.lines[0].deliveredQuantity).toBe('10.000000');
    balances = await stockService.listBalances(ctx.org.id, { productId: ctx.product.id });
    expect(balances[0].onHand).toBe('0.000000');
    expect(balances[0].reserved).toBe('0.000000');

    const movements = await stockService.listMovements(ctx.org.id, { productId: ctx.product.id });
    expect(movements.filter((movement) => movement.movementType === 'sales_issue')).toHaveLength(2);
  });

  it('scopes sales orders to the active organization', async () => {
    const ctx = await seed();
    const order = await salesOrders.create(ctx.org.id, {
      customerId: ctx.customer.id,
      warehouseId: ctx.warehouse.id,
      orderDate: '2026-11-30',
      lines: [{ productId: ctx.product.id, quantity: '1', unitId: ctx.unit.id, unitPrice: '10' }],
    }, ctx.actor);
    await expect(
      salesOrders.get('00000000-0000-4000-8000-000000000000', order.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});