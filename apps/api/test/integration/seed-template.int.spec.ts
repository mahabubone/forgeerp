import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import {
  accounts,
  boms,
  organizations,
  products,
  salesInvoices,
  salesOrders,
  users,
  warehouses,
  workOrders,
} from '../../src/db/schema';
import { seedNorthstarOrganization } from '../../src/db/seed-template';
import { resetDatabase } from '../helpers';

async function counts(organizationId: string) {
  return {
    products: (await db.select().from(products).where(eq(products.organizationId, organizationId))).length,
    warehouses: (await db.select().from(warehouses).where(eq(warehouses.organizationId, organizationId))).length,
    accounts: (await db.select().from(accounts).where(eq(accounts.organizationId, organizationId))).length,
    boms: (await db.select().from(boms).where(eq(boms.organizationId, organizationId))).length,
    workOrders: (await db.select().from(workOrders).where(eq(workOrders.organizationId, organizationId))).length,
    salesOrders: (await db.select().from(salesOrders).where(eq(salesOrders.organizationId, organizationId))).length,
    salesInvoices: (await db.select().from(salesInvoices).where(eq(salesInvoices.organizationId, organizationId))).length,
  };
}

describe('Northstar seed template (integration)', () => {
  beforeEach(resetDatabase);

  it('is deterministic and idempotent when seeded twice', async () => {
    const [user] = await db
      .insert(users)
      .values({ email: 'seed-template@test.local', passwordHash: 'hash', fullName: 'Seed Admin' })
      .returning();
    const [organization] = await db
      .insert(organizations)
      .values({
        name: 'Seed Template Org',
        businessIdentifier: 'SEED-TEMPLATE',
        baseCurrency: 'BDT',
        timezone: 'Asia/Dhaka',
      })
      .returning();

    await seedNorthstarOrganization(organization, user, {
      passwordHash: 'hash',
      includeLocalDemoUsers: false,
    });
    const first = await counts(organization.id);
    await seedNorthstarOrganization(organization, user, {
      passwordHash: 'hash',
      includeLocalDemoUsers: false,
    });
    const second = await counts(organization.id);

    expect(first.products).toBe(3);
    expect(first.warehouses).toBe(2);
    expect(first.boms).toBeGreaterThan(0);
    expect(first.workOrders).toBeGreaterThan(0);
    expect(first.salesOrders).toBeGreaterThan(0);
    expect(second).toEqual(first);
  });
});
