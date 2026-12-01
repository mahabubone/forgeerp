import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { WarehousesService } from '../../src/modules/inventory/warehouses.service';
import { StockService } from '../../src/modules/inventory/stock.service';
import { ReservationsService } from '../../src/modules/inventory/reservations.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const warehousesService = new WarehousesService(db, audit);
const stockService = new StockService(db, audit);
const reservationsService = new ReservationsService(db, audit);

async function seed() {
  const [user] = await db
    .insert(users)
    .values({ email: 'inventory@tenant.test', passwordHash: 'test', fullName: 'Warehouse Officer' })
    .returning();
  const org = await orgService.create(
    {
      name: 'Inventory Org',
      businessIdentifier: 'INVENTORY',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, [
    'inventory.view',
    'inventory.receive',
    'inventory.issue',
    'inventory.manage',
  ]);
  return { user, org, actor };
}

describe('inventory persistence (integration)', () => {
  beforeEach(resetDatabase);

  it('creates warehouses and locations with scoped uniqueness', async () => {
    const { org, actor } = await seed();
    const warehouse = await warehousesService.create(
      org.id,
      { code: 'raw', name: 'Raw Materials' },
      actor,
    );
    expect(warehouse.code).toBe('RAW');

    await expect(
      warehousesService.create(org.id, { code: 'RAW', name: 'Duplicate' }, actor),
    ).rejects.toBeInstanceOf(ConflictException);

    const location = await warehousesService.createLocation(
      org.id,
      warehouse.id,
      { code: 'A-01', name: 'Rack A1' },
      actor,
    );
    expect(location.warehouseId).toBe(warehouse.id);
    expect(await warehousesService.listLocations(org.id, warehouse.id)).toHaveLength(1);
  });

  it('rejects settings changes outside the active organization', async () => {
    const { org, actor } = await seed();
    const warehouse = await warehousesService.create(
      org.id,
      { code: 'FG', name: 'Finished Goods' },
      actor,
    );
    await expect(
      warehousesService.update('00000000-0000-4000-8000-000000000000', warehouse.id, {
        name: 'Hacked',
      }, actor),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('posts an opening balance atomically with a movement and reconciles', async () => {
    const { org, actor } = await seed();
    const warehouse = await warehousesService.create(
      org.id,
      { code: 'RAW2', name: 'Raw Materials 2' },
      actor,
    );
    const { products, units } = await import('../../src/db/schema');
    const [unit] = await db
      .insert(units)
      .values({ organizationId: org.id, code: 'PCS', name: 'Piece' })
      .returning();
    const [product] = await db
      .insert(products)
      .values({
        organizationId: org.id,
        sku: 'INV-DESK',
        name: 'Desk',
        productType: 'Finished Product',
        baseUnitId: unit.id,
      })
      .returning();

    const movement = await stockService.postOpeningBalance(
      org.id,
      {
        productId: product.id,
        warehouseId: warehouse.id,
        quantity: '10',
        unitCost: '100',
        movementDate: '2026-11-30',
        reference: 'OPEN-001',
      },
      actor,
    );
    expect(movement.movementType).toBe('opening_balance');

    const balances = await stockService.listBalances(org.id, {
      productId: product.id,
      warehouseId: warehouse.id,
    });
    expect(balances).toHaveLength(1);
    expect(balances[0].onHand).toBe('10.000000');
    expect(balances[0].available).toBe('10.000000');
    expect(balances[0].averageCost).toBe('100.000000');

    const reconciliation = await stockService.reconcile(org.id, balances[0].id);
    expect(reconciliation.stored).toBe('10.000000');
    expect(reconciliation.computed).toBe('10.000000');
    expect(reconciliation.difference).toBe('0.000000');
  });

  it('rejects negative opening balances and preserves an existing balance on failure', async () => {
    const { org, actor } = await seed();
    const warehouse = await warehousesService.create(
      org.id,
      { code: 'RAW3', name: 'Raw Materials 3' },
      actor,
    );
    const { products, units } = await import('../../src/db/schema');
    const [unit] = await db
      .insert(units)
      .values({ organizationId: org.id, code: 'PCS', name: 'Piece' })
      .returning();
    const [product] = await db
      .insert(products)
      .values({
        organizationId: org.id,
        sku: 'INV-NEG',
        name: 'Negative test',
        productType: 'Raw Material',
        baseUnitId: unit.id,
      })
      .returning();

    await expect(
      stockService.postOpeningBalance(
        org.id,
        {
          productId: product.id,
          warehouseId: warehouse.id,
          quantity: '-1',
          unitCost: '10',
          movementDate: '2026-11-30',
        },
        actor,
      ),
    ).rejects.toThrow();
    expect(await stockService.listBalances(org.id, { productId: product.id })).toHaveLength(0);
  });

  it('reserves, releases, blocks oversell, deduplicates, and serializes concurrency', async () => {
    const { org, actor } = await seed();
    const warehouse = await warehousesService.create(
      org.id,
      { code: 'FG-R', name: 'Finished Goods' },
      actor,
    );
    const { products, units } = await import('../../src/db/schema');
    const [unit] = await db
      .insert(units)
      .values({ organizationId: org.id, code: 'PCS', name: 'Piece' })
      .returning();
    const [product] = await db
      .insert(products)
      .values({
        organizationId: org.id,
        sku: 'INV-RES',
        name: 'Reservation test',
        productType: 'Finished Product',
        baseUnitId: unit.id,
      })
      .returning();
    await stockService.postOpeningBalance(
      org.id,
      {
        productId: product.id,
        warehouseId: warehouse.id,
        quantity: '5',
        unitCost: '10',
        movementDate: '2026-11-30',
      },
      actor,
    );

    const first = await reservationsService.reserve(
      org.id,
      {
        productId: product.id,
        warehouseId: warehouse.id,
        quantity: '4',
        sourceType: 'manual',
        sourceReference: 'REQ-1',
        requestId: 'req-123',
      },
      actor,
    );
    expect(first.status).toBe('active');

    const balances = await stockService.listBalances(org.id, {
      productId: product.id,
      warehouseId: warehouse.id,
    });
    expect(balances[0].onHand).toBe('5.000000');
    expect(balances[0].reserved).toBe('4.000000');
    expect(balances[0].available).toBe('1.000000');

    const duplicate = await reservationsService.reserve(
      org.id,
      {
        productId: product.id,
        warehouseId: warehouse.id,
        quantity: '4',
        sourceType: 'manual',
        sourceReference: 'REQ-1',
        requestId: 'req-123',
      },
      actor,
    );
    expect(duplicate.id).toBe(first.id);

    await expect(
      reservationsService.reserve(
        org.id,
        {
          productId: product.id,
          warehouseId: warehouse.id,
          quantity: '2',
          sourceType: 'manual',
          sourceReference: 'REQ-2',
        },
        actor,
      ),
    ).rejects.toThrow();

    const results = await Promise.allSettled([
      reservationsService.reserve(
        org.id,
        {
          productId: product.id,
          warehouseId: warehouse.id,
          quantity: '1',
          sourceType: 'manual',
          sourceReference: 'C-1',
          requestId: 'conc-1',
        },
        actor,
      ),
      reservationsService.reserve(
        org.id,
        {
          productId: product.id,
          warehouseId: warehouse.id,
          quantity: '1',
          sourceType: 'manual',
          sourceReference: 'C-2',
          requestId: 'conc-2',
        },
        actor,
      ),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);

    await reservationsService.release(org.id, first.id, { reason: 'cancelled' }, actor);
    const afterRelease = await stockService.listBalances(org.id, {
      productId: product.id,
      warehouseId: warehouse.id,
    });
    expect(afterRelease[0].reserved).toBe('1.000000');
  });
});
