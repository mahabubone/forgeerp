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
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
let organizationId: string;
let productId: string;
const jar = new CookieJar();

async function request(method: string, path: string, body?: unknown) {
  const headers: Record<string, string> = { ...jar.header() };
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

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;

  const [organization] = await db
    .insert(organizations)
    .values({
      name: 'Inventory E2E Org',
      businessIdentifier: 'INV-E2E-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  organizationId = organization.id;

  const [user] = await db
    .insert(users)
    .values({
      email: 'admin@inventory-e2e.test',
      passwordHash: await hashPassword('e2e-pass'),
      fullName: 'Warehouse Admin',
    })
    .returning();
  const [membership] = await db
    .insert(memberships)
    .values({ organizationId, userId: user.id, status: 'active' })
    .returning();
  const [role] = await db
    .insert(roles)
    .values({ organizationId, name: 'Owner', permissions: [...ALL_PERMISSIONS] })
    .returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });

  const [unit] = await db
    .insert(units)
    .values({ organizationId, code: 'PCS', name: 'Piece' })
    .returning();
  const [product] = await db
    .insert(products)
    .values({
      organizationId,
      sku: 'E2E-INV-DESK',
      name: 'Desk',
      productType: 'Finished Product',
      baseUnitId: unit.id,
    })
    .returning();
  productId = product.id;

  expect((await request('POST', '/auth/login', {
    email: 'admin@inventory-e2e.test',
    password: 'e2e-pass',
  })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('S3 inventory end-to-end workflow', () => {
  it('traces stock from warehouse setup through reservation and release', async () => {
    const warehouse = await request('POST', '/warehouses', {
      code: 'FG-E2E',
      name: 'Finished Goods E2E',
    });
    expect(warehouse.status).toBe(201);

    const location = await request('POST', `/warehouses/${warehouse.payload.id}/locations`, {
      code: 'RACK-1',
      name: 'Rack 1',
    });
    expect(location.status).toBe(201);

    const posted = await request('POST', '/stock/opening-balance', {
      productId,
      warehouseId: warehouse.payload.id,
      quantity: '8',
      unitCost: '250',
      movementDate: '2026-11-30',
      reference: 'E2E-OPEN',
    });
    expect(posted.status).toBe(201);

    let stock = await request('GET', `/stock?productId=${productId}&warehouseId=${warehouse.payload.id}`);
    expect(stock.payload[0].onHand).toBe('8.000000');
    expect(stock.payload[0].reserved).toBe('0.000000');
    expect(stock.payload[0].available).toBe('8.000000');
    expect(stock.payload[0].incoming).toBe('0.000000');

    const reservation = await request('POST', '/reservations', {
      productId,
      warehouseId: warehouse.payload.id,
      quantity: '3',
      sourceType: 'manual',
      sourceReference: 'E2E-ORDER',
      requestId: 'e2e-res-1',
    });
    expect(reservation.status).toBe(201);

    stock = await request('GET', `/stock?productId=${productId}&warehouseId=${warehouse.payload.id}`);
    expect(stock.payload[0].onHand).toBe('8.000000');
    expect(stock.payload[0].reserved).toBe('3.000000');
    expect(stock.payload[0].available).toBe('5.000000');

    const released = await request('POST', `/reservations/${reservation.payload.id}/release`, {
      reason: 'customer cancelled',
    });
    expect(released.status).toBe(201);

    stock = await request('GET', `/stock?productId=${productId}&warehouseId=${warehouse.payload.id}`);
    expect(stock.payload[0].reserved).toBe('0.000000');
    expect(stock.payload[0].available).toBe('8.000000');

    const ledger = await request('GET', `/stock-movements?productId=${productId}&movementType=opening_balance`);
    expect(ledger.payload).toHaveLength(1);

    const reconciliation = await request(
      'GET',
      `/stock-balances/${stock.payload[0].id}/reconciliation`,
    );
    expect(reconciliation.payload.difference).toBe('0.000000');
  });
});
