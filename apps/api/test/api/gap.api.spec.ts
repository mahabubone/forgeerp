import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import {
  memberships,
  membershipRoles,
  organizations,
  products,
  roles,
  units,
  users,
} from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';

let app: INestApplication;
let base: string;
let organizationId: string;
let productId: string;
let unitId: string;
let sourceWarehouseId: string;
let destinationWarehouseId: string;
const admin = new CookieJar();
const viewer = new CookieJar();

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

async function seedUser(email: string, permissions: string[]) {
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword('gap-pass'), fullName: email })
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
      name: 'Gap API Org',
      businessIdentifier: 'GAP-API-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  organizationId = organization.id;
  await seedUser('admin@gap.test', [...ALL_PERMISSIONS]);
  await seedUser('viewer@gap.test', ['inventory.view', 'org.view', 'finance.view']);

  const [unit] = await db
    .insert(units)
    .values({ organizationId, code: 'PCS', name: 'Piece' })
    .returning();
  unitId = unit.id;
  const [product] = await db
    .insert(products)
    .values({
      organizationId,
      sku: 'GAP-API-DESK',
      name: 'Desk',
      productType: 'Finished Product',
      baseUnitId: unit.id,
    })
    .returning();
  productId = product.id;

  await request(admin, 'POST', '/auth/login', { email: 'admin@gap.test', password: 'gap-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@gap.test', password: 'gap-pass' });

  const source = await request(admin, 'POST', '/warehouses', { code: 'WH-A', name: 'Warehouse A' });
  sourceWarehouseId = source.payload.id;
  const destination = await request(admin, 'POST', '/warehouses', { code: 'WH-B', name: 'Warehouse B' });
  destinationWarehouseId = destination.payload.id;

  await request(admin, 'POST', '/stock/opening-balance', {
    productId,
    warehouseId: sourceWarehouseId,
    quantity: '20',
    unitCost: '100',
    movementDate: '2026-11-30',
  });
});

afterAll(async () => {
  await app?.close();
});

describe('gap closure API', () => {
  it('creates and posts a transfer with permission checks', async () => {
    expect((await request(viewer, 'GET', '/transfers')).status).toBe(200);
    expect((await request(viewer, 'POST', '/transfers', {})).status).toBe(403);

    const created = await request(admin, 'POST', '/transfers', {
      sourceWarehouseId,
      destinationWarehouseId,
      transferDate: '2026-11-30',
      lines: [{ productId, quantity: '5', unitId }],
    });
    expect(created.status).toBe(201);
    expect(created.payload.status).toBe('DRAFT');

    const posted = await request(admin, 'POST', `/transfers/${created.payload.id}/post`);
    expect(posted.status).toBe(201);
    expect(posted.payload.status).toBe('POSTED');

    const source = await request(admin, 'GET', `/stock?productId=${productId}&warehouseId=${sourceWarehouseId}`);
    const destination = await request(admin, 'GET', `/stock?productId=${productId}&warehouseId=${destinationWarehouseId}`);
    expect(source.payload[0].onHand).toBe('15.000000');
    expect(destination.payload[0].onHand).toBe('5.000000');
  });

  it('rejects a transfer with identical source and destination', async () => {
    const created = await request(admin, 'POST', '/transfers', {
      sourceWarehouseId,
      destinationWarehouseId: sourceWarehouseId,
      transferDate: '2026-11-30',
      lines: [{ productId, quantity: '1', unitId }],
    });
    expect(created.status).toBe(400);
  });

  it('creates and posts an adjustment', async () => {
    const created = await request(admin, 'POST', '/stock-adjustments', {
      warehouseId: sourceWarehouseId,
      adjustmentDate: '2026-11-30',
      reason: 'Cycle count correction',
      lines: [{ productId, quantity: '3' }],
    });
    expect(created.status).toBe(201);
    const posted = await request(admin, 'POST', `/stock-adjustments/${created.payload.id}/post`);
    expect(posted.status).toBe(201);
    expect(posted.payload.status).toBe('POSTED');
  });

  it('creates and posts a stock count and reports variance', async () => {
    const created = await request(admin, 'POST', '/stock-counts', {
      warehouseId: sourceWarehouseId,
      countDate: '2026-11-30',
      lines: [{ productId, systemQuantity: '18', countedQuantity: '17' }],
    });
    expect(created.status).toBe(201);
    const detail = await request(admin, 'GET', `/stock-counts/${created.payload.id}`);
    expect(detail.payload.lines[0].variance).toBe('-1.000000');
    const posted = await request(admin, 'POST', `/stock-counts/${created.payload.id}/post`);
    expect(posted.status).toBe(201);
  });

  it('manages payment terms and tax rates with admin permission', async () => {
    expect((await request(viewer, 'POST', '/payment-terms', { code: 'X', name: 'X' })).status).toBe(403);

    const term = await request(admin, 'POST', '/payment-terms', { code: 'net15', name: 'Net 15' });
    expect(term.status).toBe(201);
    expect(term.payload.code).toBe('NET15');
    expect((await request(admin, 'POST', '/payment-terms', { code: 'NET15', name: 'Dup' })).status).toBe(409);

    const tax = await request(admin, 'POST', '/tax-rates', { code: 'vat', name: 'VAT', rate: '0.15' });
    expect(tax.status).toBe(201);
    expect(tax.payload.rate).toBe('0.150000');
  });

  it('configures document numbering', async () => {
    const updated = await request(admin, 'PATCH', '/document-numbering/sales_order', { prefix: 'SO', resetPolicy: 'yearly' });
    expect(updated.status).toBe(200);
    const list = await request(admin, 'GET', '/document-numbering');
    expect(list.payload.some((row: { documentType: string }) => row.documentType === 'sales_order')).toBe(true);
  });

  it('creates a cash/bank account with an opening balance', async () => {
    expect((await request(viewer, 'POST', '/cash-bank-accounts', {})).status).toBe(403);
    const created = await request(admin, 'POST', '/cash-bank-accounts', {
      code: 'bank1',
      name: 'Operating',
      accountType: 'Bank',
      openingBalance: '0',
    });
    expect(created.status).toBe(201);
    expect(created.payload.code).toBe('BANK1');
    const list = await request(admin, 'GET', '/cash-bank-accounts');
    expect(list.payload).toHaveLength(1);
  });
});