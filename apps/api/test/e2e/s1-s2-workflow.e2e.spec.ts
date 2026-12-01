import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import {
  memberships,
  membershipRoles,
  organizations,
  roles,
  users,
} from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
const admin = new CookieJar();
const warehouse = new CookieJar();

async function request(
  jar: CookieJar,
  method: string,
  path: string,
  body?: unknown,
  authenticated = true,
) {
  const headers: Record<string, string> = { ...(authenticated ? jar.header() : {}) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  jar.capture(response);
  const text = await response.text();
  return { status: response.status, payload: text ? JSON.parse(text) : undefined };
}

async function seedUser(email: string, permissions: string[], organizationId: string) {
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword('e2e-pass'), fullName: email })
    .returning();
  const [membership] = await db
    .insert(memberships)
    .values({ organizationId, userId: user.id, status: 'active' })
    .returning();
  const [role] = await db
    .insert(roles)
    .values({ organizationId, name: `role-${email}`, permissions })
    .returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });
}

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;

  const [organization] = await db
    .insert(organizations)
    .values({
      name: 'E2E Furniture Works',
      businessIdentifier: 'E2E-FURNITURE',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  await seedUser('admin@e2e.test', [...ALL_PERMISSIONS], organization.id);
  await seedUser('warehouse@e2e.test', ['product.view', 'inventory.view'], organization.id);

  expect((await request(admin, 'POST', '/auth/login', {
    email: 'admin@e2e.test',
    password: 'e2e-pass',
  })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('S1 + S2 end-to-end workflow', () => {
  it('traces organization setup through catalog and partner master data', async () => {
    const pcs = await request(admin, 'POST', '/units', { code: 'E2E-PCS', name: 'Piece' });
    const sheet = await request(admin, 'POST', '/units', { code: 'E2E-SHEET', name: 'Sheet' });
    expect(pcs.status).toBe(201);
    expect(sheet.status).toBe(201);

    const conversion = await request(admin, 'POST', '/units/conversions', {
      fromUnitId: sheet.payload.id,
      toUnitId: pcs.payload.id,
      factor: '0.5',
    });
    expect(conversion.status).toBe(201);

    const category = await request(admin, 'POST', '/categories', {
      code: 'E2E-FURN',
      name: 'Furniture',
    });
    expect(category.status).toBe(201);

    const product = await request(admin, 'POST', '/products', {
      sku: 'E2E-DESK-001',
      name: 'Office Desk',
      productType: 'Finished Product',
      categoryId: category.payload.id,
      baseUnitId: pcs.payload.id,
      salesPrice: '15000.75',
    });
    expect(product.status).toBe(201);
    expect(product.payload.currency).toBe('BDT');

    const tracking = await request(admin, 'PATCH', `/products/${product.payload.id}/tracking`, {
      inventoryTracking: true,
      barcode: 'E2E-DESK-BC',
      reorderPoint: '4',
      purchaseUnitId: sheet.payload.id,
    });
    expect(tracking.status).toBe(200);
    expect(tracking.payload.inventoryTracking).toBe(true);

    const filtered = await request(admin, 'GET', '/products?productType=Finished%20Product&status=active');
    expect(filtered.status).toBe(200);
    expect(filtered.payload).toHaveLength(1);

    const customer = await request(admin, 'POST', '/customers', {
      code: 'E2E-CUST',
      name: 'E2E Customer',
      contacts: [{ name: 'Buyer', email: 'buyer@e2e.test' }],
      creditLimit: '200000',
    });
    const supplier = await request(admin, 'POST', '/suppliers', {
      code: 'E2E-SUP',
      name: 'E2E Supplier',
      bankDetails: { bankName: 'E2E Bank' },
    });
    expect(customer.status).toBe(201);
    expect(supplier.status).toBe(201);

    const customerView = await request(admin, 'GET', `/customers/${customer.payload.id}`);
    const supplierView = await request(admin, 'GET', `/suppliers/${supplier.payload.id}`);
    expect(customerView.payload.creditLimit).toBe('200000.000000');
    expect(supplierView.payload.bankDetails.bankName).toBe('E2E Bank');
  });

  it('enforces permissions and sessions across the same workflow', async () => {
    expect((await request(warehouse, 'POST', '/auth/login', {
      email: 'warehouse@e2e.test',
      password: 'e2e-pass',
    })).status).toBe(200);

    expect((await request(warehouse, 'GET', '/products')).status).toBe(200);
    expect((await request(warehouse, 'POST', '/products', {
      sku: 'FORBIDDEN',
      name: 'Forbidden',
      productType: 'Service',
      baseUnitId: '00000000-0000-4000-8000-000000000000',
    })).status).toBe(403);
    expect((await request(warehouse, 'GET', '/customers')).status).toBe(403);

    expect((await request(admin, 'POST', '/auth/logout')).status).toBe(200);
    expect((await request(admin, 'GET', '/auth/me')).status).toBe(401);
  });
});
