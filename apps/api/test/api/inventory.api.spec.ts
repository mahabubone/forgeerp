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
let warehouseId: string;
let balanceId: string;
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
    .values({ email, passwordHash: await hashPassword('inventory-pass'), fullName: email })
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
      name: 'Inventory API Org',
      businessIdentifier: 'INV-API-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  organizationId = organization.id;
  await seedUser('admin@inventory.test', [...ALL_PERMISSIONS]);
  await seedUser('viewer@inventory.test', ['inventory.view']);

  const [unit] = await db
    .insert(units)
    .values({ organizationId, code: 'PCS', name: 'Piece' })
    .returning();
  const [product] = await db
    .insert(products)
    .values({
      organizationId,
      sku: 'INV-API-DESK',
      name: 'Desk',
      productType: 'Finished Product',
      baseUnitId: unit.id,
    })
    .returning();
  productId = product.id;

  await request(admin, 'POST', '/auth/login', {
    email: 'admin@inventory.test',
    password: 'inventory-pass',
  });
  await request(viewer, 'POST', '/auth/login', {
    email: 'viewer@inventory.test',
    password: 'inventory-pass',
  });
});

afterAll(async () => {
  await app?.close();
});

describe('inventory API', () => {
  it('creates warehouses and locations with permission checks', async () => {
    expect((await request(viewer, 'GET', '/warehouses')).status).toBe(200);
    expect((await request(viewer, 'POST', '/warehouses', { code: 'NO', name: 'No' })).status).toBe(
      403,
    );

    const created = await request(admin, 'POST', '/warehouses', {
      code: 'raw',
      name: 'Raw Materials',
    });
    expect(created.status).toBe(201);
    warehouseId = created.payload.id;
    expect(created.payload.code).toBe('RAW');

    expect((await request(admin, 'POST', '/warehouses', {
      code: 'RAW',
      name: 'Duplicate',
    })).status).toBe(409);

    const location = await request(admin, 'POST', `/warehouses/${warehouseId}/locations`, {
      code: 'A-01',
      name: 'Rack A1',
    });
    expect(location.status).toBe(201);
    expect((await request(admin, 'GET', `/warehouses/${warehouseId}/locations`)).payload).toHaveLength(1);
  });

  it('posts opening balances and exposes the immutable ledger', async () => {
    expect((await request(admin, 'POST', '/stock/opening-balance', {
      productId,
      warehouseId,
      quantity: '-1',
      unitCost: '10',
      movementDate: '2026-11-30',
    })).status).toBe(400);

    const posted = await request(admin, 'POST', '/stock/opening-balance', {
      productId,
      warehouseId,
      quantity: '10',
      unitCost: '100',
      movementDate: '2026-11-30',
      reference: 'OPEN-API',
    });
    expect(posted.status).toBe(201);

    const stock = await request(admin, 'GET', `/stock?productId=${productId}&warehouseId=${warehouseId}`);
    expect(stock.status).toBe(200);
    expect(stock.payload[0].onHand).toBe('10.000000');
    expect(stock.payload[0].available).toBe('10.000000');
    balanceId = stock.payload[0].id;

    const movements = await request(admin, 'GET', '/stock-movements?movementType=opening_balance');
    expect(movements.payload).toHaveLength(1);

    const reconciliation = await request(admin, 'GET', `/stock-balances/${balanceId}/reconciliation`);
    expect(reconciliation.payload.difference).toBe('0.000000');

    expect((await request(admin, 'PATCH', `/stock-movements/${posted.payload.id}`, {
      quantity: '99',
    })).status).toBe(404);
  });

  it('reserves and releases stock idempotently', async () => {
    const reserveBody = {
      productId,
      warehouseId,
      quantity: '4',
      sourceType: 'manual',
      sourceReference: 'REQ-API',
      requestId: 'api-req-1',
    };
    const reserved = await request(admin, 'POST', '/reservations', reserveBody);
    expect(reserved.status).toBe(201);
    const duplicate = await request(admin, 'POST', '/reservations', reserveBody);
    expect(duplicate.payload.id).toBe(reserved.payload.id);

    const stock = await request(admin, 'GET', `/stock?productId=${productId}&warehouseId=${warehouseId}`);
    expect(stock.payload[0].onHand).toBe('10.000000');
    expect(stock.payload[0].reserved).toBe('4.000000');
    expect(stock.payload[0].available).toBe('6.000000');

    expect((await request(admin, 'POST', '/reservations', {
      productId,
      warehouseId,
      quantity: '7',
      sourceType: 'manual',
      sourceReference: 'TOO-MUCH',
    })).status).toBe(400);

    const released = await request(admin, 'POST', `/reservations/${reserved.payload.id}/release`, {
      reason: 'cancelled',
    });
    expect(released.status).toBe(201);
    const after = await request(admin, 'GET', `/stock?productId=${productId}&warehouseId=${warehouseId}`);
    expect(after.payload[0].reserved).toBe('0.000000');
  });
});
