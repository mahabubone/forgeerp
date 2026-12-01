import { beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { products, units, users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { WarehousesService } from '../../src/modules/inventory/warehouses.service';
import { StockService } from '../../src/modules/inventory/stock.service';
import { InventoryGapService } from '../../src/modules/inventory/gap.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const warehousesService = new WarehousesService(db, audit);
const stockService = new StockService(db, audit);
const gap = new InventoryGapService(db, audit, stockService);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'gap-inv@tenant.test', passwordHash: 'test', fullName: 'Warehouse Officer' })
    .returning();
  const org = await orgService.create(
    { name: 'Gap Inventory Org', businessIdentifier: 'GAP-INV', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, [
    'inventory.view',
    'inventory.manage',
    'inventory.transfer',
    'inventory.receive',
    'inventory.issue',
  ]);
  const source = await warehousesService.create(org.id, { code: 'WH-A', name: 'Warehouse A' }, actor);
  const destination = await warehousesService.create(org.id, { code: 'WH-B', name: 'Warehouse B' }, actor);
  const [unit] = await db.insert(units).values({ organizationId: org.id, code: 'PCS', name: 'Piece' }).returning();
  const [product] = await db.insert(products).values({
    organizationId: org.id, sku: 'GAP-DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id,
  }).returning();
  return { user, org, actor, source, destination, unit, product };
}

describe('inventory gap operations (integration)', () => {
  beforeEach(resetDatabase);

  it('posts a transfer that moves stock between warehouses with paired movements', async () => {
    const { org, actor, source, destination, unit, product } = await seed();
    await stockService.postOpeningBalance(org.id, {
      productId: product.id, warehouseId: source.id, quantity: '10', unitCost: '50', movementDate: '2026-11-30',
    }, actor);

    const transfer = await gap.createTransfer(org.id, {
      sourceWarehouseId: source.id,
      destinationWarehouseId: destination.id,
      transferDate: '2026-11-30',
      lines: [{ productId: product.id, quantity: '5', unitId: unit.id }],
    }, actor);
    expect(transfer.status).toBe('DRAFT');

    const posted = await gap.postTransfer(org.id, transfer.id, actor);
    expect(posted.status).toBe('POSTED');

    const sourceBalance = await stockService.listBalances(org.id, { productId: product.id, warehouseId: source.id });
    const destBalance = await stockService.listBalances(org.id, { productId: product.id, warehouseId: destination.id });
    expect(sourceBalance[0].onHand).toBe('5.000000');
    expect(destBalance[0].onHand).toBe('5.000000');

    const { stockMovements } = await import('../../src/db/schema');
    const movements = await db.select().from(stockMovements);
    const transferMovements = movements.filter((m) => m.transferReference === transfer.number);
    expect(transferMovements).toHaveLength(2);
    expect(transferMovements.map((m) => m.movementType).sort()).toEqual(['transfer_in', 'transfer_out']);
  });

  it('rejects a transfer whose source and destination are the same warehouse', async () => {
    const { org, actor, source, unit, product } = await seed();
    await expect(
      gap.createTransfer(org.id, {
        sourceWarehouseId: source.id,
        destinationWarehouseId: source.id,
        transferDate: '2026-11-30',
        lines: [{ productId: product.id, quantity: '5', unitId: unit.id }],
      }, actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('posts an adjustment with a reason and creates an adjustment movement', async () => {
    const { org, actor, source, product } = await seed();
    const adjustment = await gap.createAdjustment(org.id, {
      warehouseId: source.id,
      adjustmentDate: '2026-11-30',
      reason: 'Damaged in handling',
      lines: [{ productId: product.id, quantity: '2' }],
    }, actor);
    const posted = await gap.postAdjustment(org.id, adjustment.id, actor);
    expect(posted.status).toBe('POSTED');

    const balance = await stockService.listBalances(org.id, { productId: product.id, warehouseId: source.id });
    expect(balance[0].onHand).toBe('2.000000');
  });

  it('posts a stock count variance as an adjustment movement', async () => {
    const { org, actor, source, product } = await seed();
    await stockService.postOpeningBalance(org.id, {
      productId: product.id, warehouseId: source.id, quantity: '10', unitCost: '50', movementDate: '2026-11-30',
    }, actor);

    const count = await gap.createCount(org.id, {
      warehouseId: source.id,
      countDate: '2026-11-30',
      lines: [{ productId: product.id, systemQuantity: '10', countedQuantity: '8' }],
    }, actor);
    const detail = await gap.getCount(org.id, count.id);
    expect(detail.lines[0].variance).toBe('-2.000000');

    const posted = await gap.postCount(org.id, count.id, actor);
    expect(posted.status).toBe('POSTED');

    const balance = await stockService.listBalances(org.id, { productId: product.id, warehouseId: source.id });
    expect(balance[0].onHand).toBe('8.000000');
  });

  it('rejects over-issue on a transfer beyond available stock', async () => {
    const { org, actor, source, destination, unit, product } = await seed();
    await stockService.postOpeningBalance(org.id, {
      productId: product.id, warehouseId: source.id, quantity: '3', unitCost: '50', movementDate: '2026-11-30',
    }, actor);
    const transfer = await gap.createTransfer(org.id, {
      sourceWarehouseId: source.id,
      destinationWarehouseId: destination.id,
      transferDate: '2026-11-30',
      lines: [{ productId: product.id, quantity: '5', unitId: unit.id }],
    }, actor);
    await expect(gap.postTransfer(org.id, transfer.id, actor)).rejects.toThrow();
  });

  it('blocks access to another organization and to missing records', async () => {
    const { org, actor, source, unit, product } = await seed();
    const transfer = await gap.createTransfer(org.id, {
      sourceWarehouseId: source.id,
      destinationWarehouseId: source.id === source.id ? (await warehousesService.create(org.id, { code: 'WH-C', name: 'C' }, actor)).id : source.id,
      transferDate: '2026-11-30',
      lines: [{ productId: product.id, quantity: '1', unitId: unit.id }],
    }, actor);
    await expect(
      gap.getTransfer('00000000-0000-4000-8000-000000000000', transfer.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('does not allow editing a posted transfer', async () => {
    const { org, actor, source, destination, unit, product } = await seed();
    await stockService.postOpeningBalance(org.id, {
      productId: product.id, warehouseId: source.id, quantity: '10', unitCost: '50', movementDate: '2026-11-30',
    }, actor);
    const transfer = await gap.createTransfer(org.id, {
      sourceWarehouseId: source.id,
      destinationWarehouseId: destination.id,
      transferDate: '2026-11-30',
      lines: [{ productId: product.id, quantity: '5', unitId: unit.id }],
    }, actor);
    await gap.postTransfer(org.id, transfer.id, actor);
    await expect(gap.postTransfer(org.id, transfer.id, actor)).rejects.toBeInstanceOf(BadRequestException);
  });
});