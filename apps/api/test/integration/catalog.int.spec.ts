import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { db } from '../../src/db/client';
import { products as productsTable, units as unitsTable, users } from '../../src/db/schema';
import { AuditService } from '../../src/modules/access/audit.service';
import { OrganizationsService } from '../../src/modules/organizations/organizations.service';
import { UnitsService } from '../../src/modules/catalog/units.service';
import { ProductsService } from '../../src/modules/catalog/products.service';
import { actorFor, resetDatabase } from '../helpers';

const audit = new AuditService(db);
const orgService = new OrganizationsService(db, audit);
const unitsService = new UnitsService(db, audit);
const productsService = new ProductsService(db, audit, unitsService);

async function seedOrganization() {
  const [user] = await db
    .insert(users)
    .values({ email: 'catalog@tenant.test', passwordHash: 'test-hash', fullName: 'Catalog User' })
    .returning();
  const org = await orgService.create(
    { name: 'Catalog Org', businessIdentifier: 'CATALOG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' },
    actorFor(user.id, null),
  );
  const actor = actorFor(user.id, org.id, ['product.view', 'product.manage']);
  return { org, actor };
}

describe('catalog persistence (integration)', () => {
  beforeEach(resetDatabase);

  it('stores prices as exact decimals and rejects duplicate SKUs', async () => {
    const { org, actor } = await seedOrganization();
    const [baseUnit] = await db
      .insert(unitsTable)
      .values({ organizationId: org.id, code: 'PCS', name: 'Piece' })
      .returning();

    const product = await productsService.create(
      org.id,
      {
        sku: 'desk-001',
        name: 'Office Desk',
        productType: 'Finished Product',
        baseUnitId: baseUnit.id,
        purchasePrice: '12500.50',
      },
      actor,
    );
    expect(product.sku).toBe('DESK-001');
    expect(product.currency).toBe('BDT');

    const [stored] = await db.select().from(productsTable).where(eq(productsTable.id, product.id));
    expect(stored.purchasePrice).toBe('12500.500000');

    await expect(
      productsService.create(
        org.id,
        {
          sku: 'DESK-001',
          name: 'Duplicate',
          productType: 'Finished Product',
          baseUnitId: baseUnit.id,
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('requires an explicit conversion in the override-to-base direction for tracking', async () => {
    const { org, actor } = await seedOrganization();
    const units = unitsTable;
    const [pcs] = await db
      .insert(units)
      .values({ organizationId: org.id, code: 'PCS', name: 'Piece' })
      .returning();
    const [sheet] = await db
      .insert(units)
      .values({ organizationId: org.id, code: 'SHEET', name: 'Sheet' })
      .returning();
    const [kg] = await db
      .insert(units)
      .values({ organizationId: org.id, code: 'KG', name: 'Kilogram' })
      .returning();

    const product = await productsService.create(
      org.id,
      {
        sku: 'DESK-002',
        name: 'Office Desk',
        productType: 'Finished Product',
        baseUnitId: pcs.id,
      },
      actor,
    );

    await expect(
      productsService.updateTracking(org.id, product.id, { purchaseUnitId: sheet.id }, actor),
    ).rejects.toBeInstanceOf(BadRequestException);

    await unitsService.createConversion(
      org.id,
      { fromUnitId: sheet.id, toUnitId: pcs.id, factor: '0.4' },
      actor,
    );
    const tracking = await productsService.updateTracking(
      org.id,
      product.id,
      { inventoryTracking: true, purchaseUnitId: sheet.id, reorderPoint: '5.5' },
      actor,
    );
    expect(tracking.inventoryTracking).toBe(true);
    expect(tracking.reorderPoint).toBe('5.500000');

    await expect(
      productsService.updateTracking(org.id, product.id, { purchaseUnitId: kg.id }, actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects tracking on a Service product at the persistence layer', async () => {
    const { org, actor } = await seedOrganization();
    const units = unitsTable;
    const [pcs] = await db
      .insert(units)
      .values({ organizationId: org.id, code: 'PCS', name: 'Piece' })
      .returning();
    const product = await productsService.create(
      org.id,
      { sku: 'SERVICE-1', name: 'Assembly', productType: 'Service', baseUnitId: pcs.id },
      actor,
    );
    await expect(
      productsService.updateTracking(org.id, product.id, { inventoryTracking: true }, actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
