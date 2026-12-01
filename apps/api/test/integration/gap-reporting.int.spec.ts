import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { notifications, products, suppliers, units, users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { WarehousesService } from '../../src/modules/inventory/warehouses.service';
import { StockService } from '../../src/modules/inventory/stock.service';
import { InventoryGapService } from '../../src/modules/inventory/gap.service';
import { PurchaseOrdersService } from '../../src/modules/procurement/purchase-orders.service';
import { GoodsReceiptsService } from '../../src/modules/procurement/goods-receipts.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const warehouseService = new WarehousesService(db, audit);
const stockService = new StockService(db, audit);
const gap = new InventoryGapService(db, audit, stockService);
const purchaseOrders = new PurchaseOrdersService(db, audit);
const goodsReceipts = new GoodsReceiptsService(db, audit, stockService, purchaseOrders);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'gap-rep@tenant.test', passwordHash: 'test', fullName: 'Planner' })
    .returning();
  const org = await orgService.create(
    { name: 'Gap Reporting Org', businessIdentifier: 'GAP-REP', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, [
    'inventory.view', 'inventory.manage', 'inventory.receive', 'inventory.issue',
    'procurement.view', 'procurement.create', 'procurement.approve',
  ]);
  const warehouse = await warehouseService.create(org.id, { code: 'WH', name: 'Main' }, actor);
  const [unit] = await db.insert(units).values({ organizationId: org.id, code: 'PCS', name: 'Piece' }).returning();
  const [product] = await db.insert(products).values({
    organizationId: org.id, sku: 'REP-DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id,
  }).returning();
  const [supplier] = await db.insert(suppliers).values({ organizationId: org.id, code: 'SUP', name: 'Supplier' }).returning();
  return { user, org, actor, warehouse, unit, product, supplier };
}

describe('reporting gap features (integration)', () => {
  beforeEach(resetDatabase);

  it('reports incoming quantity from open purchase orders without changing on-hand', async () => {
    const { org, actor, warehouse, unit, product, supplier } = await seed();
    const order = await purchaseOrders.create(org.id, {
      supplierId: supplier.id,
      warehouseId: warehouse.id,
      orderDate: '2026-11-30',
      expectedDate: '2026-12-05',
      lines: [{ productId: product.id, quantity: '10', unitId: unit.id, unitPrice: '100' }],
    }, actor);
    await purchaseOrders.submit(org.id, order.id, actor);
    await purchaseOrders.approve(org.id, order.id, actor);
    await purchaseOrders.markSent(org.id, order.id, actor);

    const before = await stockService.listBalances(org.id, { productId: product.id, warehouseId: warehouse.id });
    expect(before).toHaveLength(0);

    const detail = await purchaseOrders.get(org.id, order.id);
    const receipt = await goodsReceipts.create(org.id, {
      warehouseId: warehouse.id,
      receiptDate: '2026-11-30',
      sourceType: 'purchase_order',
      purchaseOrderId: order.id,
      lines: [{ purchaseOrderLineId: detail.lines[0].id, productId: product.id, receivedQuantity: '4', acceptedQuantity: '4', rejectedQuantity: '0', unitCost: '100' }],
    }, actor);
    await goodsReceipts.post(org.id, receipt.id, actor);

    const after = await stockService.listBalances(org.id, { productId: product.id, warehouseId: warehouse.id });
    expect(after[0].onHand).toBe('4.000000');
    expect(after[0].incoming).toBe('6.000000');
    expect(after[0].available).toBe('4.000000');
  });

  it('creates a low-stock notification when on-hand falls below the reorder point', async () => {
    const { user, org, actor, warehouse, product } = await seed();
    await db.update(products).set({ reorderPoint: '5' }).where(eq(products.id, product.id));
    await stockService.postOpeningBalance(org.id, {
      productId: product.id, warehouseId: warehouse.id, quantity: '10', unitCost: '50', movementDate: '2026-11-30',
    }, actor);

    const adjustment = await gap.createAdjustment(org.id, {
      warehouseId: warehouse.id,
      adjustmentDate: '2026-11-30',
      reason: 'Damage',
      lines: [{ productId: product.id, quantity: '-6' }],
    }, actor);
    await gap.postAdjustment(org.id, adjustment.id, actor);

    const rows = await db.select().from(notifications).where(eq(notifications.userId, user.id));
    const lowStock = rows.filter((row) => row.type === 'low_stock');
    expect(lowStock).toHaveLength(1);
  });
});