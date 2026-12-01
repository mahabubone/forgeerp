import { beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { products, suppliers, units, users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { WarehousesService } from '../../src/modules/inventory/warehouses.service';
import { StockService } from '../../src/modules/inventory/stock.service';
import { RequisitionsService } from '../../src/modules/procurement/requisitions.service';
import { PurchaseOrdersService } from '../../src/modules/procurement/purchase-orders.service';
import { GoodsReceiptsService } from '../../src/modules/procurement/goods-receipts.service';
import { GoodsIssuesService } from '../../src/modules/procurement/goods-issues.service';
import { SupplierBillsService } from '../../src/modules/procurement/supplier-bills.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const warehouseService = new WarehousesService(db, audit);
const stockService = new StockService(db, audit);
const purchaseOrders = new PurchaseOrdersService(db, audit);
const requisitions = new RequisitionsService(db, audit, purchaseOrders);
const goodsReceipts = new GoodsReceiptsService(db, audit, stockService, purchaseOrders);
const goodsIssues = new GoodsIssuesService(db, audit, stockService);
const supplierBills = new SupplierBillsService(db, audit);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'procurement@tenant.test', passwordHash: 'test', fullName: 'Buyer' })
    .returning();
  const org = await orgService.create(
    { name: 'Procurement Org', businessIdentifier: 'PROC-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, [
    'procurement.view', 'procurement.create', 'procurement.approve', 'procurement.manage',
    'inventory.view', 'inventory.receive', 'inventory.issue', 'finance.post',
  ]);
  const warehouse = await warehouseService.create(org.id, { code: 'RAW', name: 'Raw Materials' }, actor);
  const [unit] = await db.insert(units).values({ organizationId: org.id, code: 'PCS', name: 'Piece' }).returning();
  const [product] = await db.insert(products).values({
    organizationId: org.id, sku: 'WOOD', name: 'Wood board', productType: 'Raw Material', baseUnitId: unit.id,
  }).returning();
  const [supplier] = await db.insert(suppliers).values({
    organizationId: org.id, code: 'SUP', name: 'Supplier One',
  }).returning();
  return { org, actor, warehouse, unit, product, supplier };
}

async function approvedOrder(ctx: Awaited<ReturnType<typeof seed>>, quantity = '10', price = '100') {
  const order = await purchaseOrders.create(ctx.org.id, {
    supplierId: ctx.supplier.id,
    warehouseId: ctx.warehouse.id,
    orderDate: '2026-11-30',
    expectedDate: '2026-12-05',
    lines: [{ productId: ctx.product.id, quantity, unitId: ctx.unit.id, unitPrice: price }],
  }, ctx.actor);
  await purchaseOrders.submit(ctx.org.id, order.id, ctx.actor);
  await purchaseOrders.approve(ctx.org.id, order.id, ctx.actor);
  await purchaseOrders.markSent(ctx.org.id, order.id, ctx.actor);
  return purchaseOrders.get(ctx.org.id, order.id);
}

describe('procurement persistence (integration)', () => {
  beforeEach(resetDatabase);

  it('creates an order with unique numbering and enforces explicit state transitions', async () => {
    const ctx = await seed();
    const order = await purchaseOrders.create(ctx.org.id, {
      supplierId: ctx.supplier.id,
      warehouseId: ctx.warehouse.id,
      orderDate: '2026-11-30',
      lines: [{ productId: ctx.product.id, quantity: '10', unitId: ctx.unit.id, unitPrice: '100' }],
    }, ctx.actor);
    expect(order.number).toMatch(/^PO-/);
    await expect(
      purchaseOrders.markSent(ctx.org.id, order.id, ctx.actor),
    ).rejects.toBeInstanceOf(BadRequestException);
    await purchaseOrders.submit(ctx.org.id, order.id, ctx.actor);
    await purchaseOrders.approve(ctx.org.id, order.id, ctx.actor);
    await purchaseOrders.markSent(ctx.org.id, order.id, ctx.actor);
    expect((await purchaseOrders.get(ctx.org.id, order.id)).status).toBe('SENT');
  });

  it('converts an approved requisition exactly once', async () => {
    const ctx = await seed();
    const requisition = await requisitions.create(ctx.org.id, {
      warehouseId: ctx.warehouse.id,
      lines: [{ productId: ctx.product.id, quantity: '5', unitId: ctx.unit.id }],
    }, ctx.actor);
    await requisitions.submit(ctx.org.id, requisition.id, ctx.actor);
    await requisitions.approve(ctx.org.id, requisition.id, ctx.actor);
    const converted = await requisitions.convert(ctx.org.id, requisition.id, {
      supplierId: ctx.supplier.id,
      orderDate: '2026-11-30',
    }, ctx.actor);
    expect(converted.status).toBe('CONVERTED');
    expect(converted.purchaseOrderId).toBeTruthy();
    expect((await requisitions.convert(ctx.org.id, requisition.id, {
      supplierId: ctx.supplier.id,
      orderDate: '2026-11-30',
    }, ctx.actor)).purchaseOrderId).toBe(converted.purchaseOrderId);
  });

  it('posts partial receipts against an order and enforces remaining quantity', async () => {
    const ctx = await seed();
    const order = await approvedOrder(ctx);
    const receipt = await goodsReceipts.create(ctx.org.id, {
      warehouseId: ctx.warehouse.id,
      receiptDate: '2026-11-30',
      sourceType: 'purchase_order',
      purchaseOrderId: order.id,
      lines: [{ purchaseOrderLineId: order.lines[0].id, productId: ctx.product.id, receivedQuantity: '4', acceptedQuantity: '4', rejectedQuantity: '0', unitCost: '100' }],
    }, ctx.actor);
    await goodsReceipts.post(ctx.org.id, receipt.id, ctx.actor);

    const detail = await purchaseOrders.get(ctx.org.id, order.id);
    expect(detail.status).toBe('PARTIALLY_RECEIVED');
    expect(detail.lines[0].receivedQuantity).toBe('4.000000');
    expect(detail.lines[0].remainingQuantity).toBe('6.000000');

    const balances = await stockService.listBalances(ctx.org.id, { productId: ctx.product.id });
    expect(balances[0].onHand).toBe('4.000000');

    const tooMuch = await goodsReceipts.create(ctx.org.id, {
      warehouseId: ctx.warehouse.id,
      receiptDate: '2026-11-30',
      sourceType: 'purchase_order',
      purchaseOrderId: order.id,
      lines: [{ purchaseOrderLineId: order.lines[0].id, productId: ctx.product.id, receivedQuantity: '7', acceptedQuantity: '7', rejectedQuantity: '0', unitCost: '100' }],
    }, ctx.actor);
    await expect(goodsReceipts.post(ctx.org.id, tooMuch.id, ctx.actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('records rejected quantity without stock effect', async () => {
    const ctx = await seed();
    const receipt = await goodsReceipts.create(ctx.org.id, {
      warehouseId: ctx.warehouse.id,
      receiptDate: '2026-11-30',
      sourceType: 'manual',
      lines: [{ productId: ctx.product.id, receivedQuantity: '5', acceptedQuantity: '3', rejectedQuantity: '2', unitCost: '100' }],
    }, ctx.actor);
    await goodsReceipts.post(ctx.org.id, receipt.id, ctx.actor);
    const balances = await stockService.listBalances(ctx.org.id, { productId: ctx.product.id });
    expect(balances[0].onHand).toBe('3.000000');
    const movements = await stockService.listMovements(ctx.org.id, { productId: ctx.product.id });
    expect(movements).toHaveLength(1);
    expect(movements[0].quantity).toBe('3.000000');
  });

  it('validates available stock on goods issues', async () => {
    const ctx = await seed();
    await stockService.postOpeningBalance(ctx.org.id, {
      productId: ctx.product.id, warehouseId: ctx.warehouse.id, quantity: '5', unitCost: '10', movementDate: '2026-11-30',
    }, ctx.actor);
    const issue = await goodsIssues.create(ctx.org.id, {
      warehouseId: ctx.warehouse.id, issueDate: '2026-11-30', purpose: 'production', sourceType: 'work_order', sourceReference: 'WO-1',
      lines: [{ productId: ctx.product.id, quantity: '6' }],
    }, ctx.actor);
    await expect(goodsIssues.post(ctx.org.id, issue.id, ctx.actor)).rejects.toBeInstanceOf(BadRequestException);
    const balances = await stockService.listBalances(ctx.org.id, { productId: ctx.product.id });
    expect(balances[0].onHand).toBe('5.000000');
  });

  it('detects bill variances and requires acknowledgement before posting', async () => {
    const ctx = await seed();
    const order = await approvedOrder(ctx, '10', '100');
    const createdReceipt = await goodsReceipts.create(ctx.org.id, {
      warehouseId: ctx.warehouse.id,
      receiptDate: '2026-11-30',
      sourceType: 'purchase_order',
      purchaseOrderId: order.id,
      lines: [{ purchaseOrderLineId: order.lines[0].id, productId: ctx.product.id, receivedQuantity: '8', acceptedQuantity: '8', rejectedQuantity: '0', unitCost: '100' }],
    }, ctx.actor);
    await goodsReceipts.post(ctx.org.id, createdReceipt.id, ctx.actor);
    const receipt = await goodsReceipts.get(ctx.org.id, createdReceipt.id);

    const bill = await supplierBills.create(ctx.org.id, {
      supplierId: ctx.supplier.id,
      purchaseOrderId: order.id,
      billDate: '2026-11-30',
      lines: [{ productId: ctx.product.id, quantity: '10', unitPrice: '110', receiptLineId: receipt.lines[0].id }],
    }, ctx.actor);
    const matching = await supplierBills.matching(ctx.org.id, bill.id);
    expect(matching.lines[0].quantityVariance).toBe('2.000000');
    expect(matching.lines[0].priceVariance).toBe('10.000000');
    await expect(supplierBills.post(ctx.org.id, bill.id, {}, ctx.actor)).rejects.toBeInstanceOf(BadRequestException);
    await supplierBills.post(ctx.org.id, bill.id, { acknowledgeVariance: true }, ctx.actor);
    expect((await supplierBills.get(ctx.org.id, bill.id)).status).toBe('POSTED');
    expect((await supplierBills.outstandingPayable(ctx.org.id, ctx.supplier.id)).amount).toBe('1100.000000');
  });

  it('scopes orders to the active organization', async () => {
    const ctx = await seed();
    const order = await purchaseOrders.create(ctx.org.id, {
      supplierId: ctx.supplier.id,
      warehouseId: ctx.warehouse.id,
      orderDate: '2026-11-30',
      lines: [{ productId: ctx.product.id, quantity: '1', unitId: ctx.unit.id, unitPrice: '10' }],
    }, ctx.actor);
    await expect(
      purchaseOrders.get('00000000-0000-4000-8000-000000000000', order.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
