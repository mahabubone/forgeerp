import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import {
  customers,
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
let productId: string;
let unitId: string;
let customerId: string;
let warehouseId: string;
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
      name: 'Sales E2E Org',
      businessIdentifier: 'SALES-E2E-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  const [user] = await db
    .insert(users)
    .values({
      email: 'admin@sales-e2e.test',
      passwordHash: await hashPassword('e2e-pass'),
      fullName: 'Sales Admin',
    })
    .returning();
  const [membership] = await db
    .insert(memberships)
    .values({ organizationId: organization.id, userId: user.id, status: 'active' })
    .returning();
  const [role] = await db
    .insert(roles)
    .values({ organizationId: organization.id, name: 'Owner', permissions: [...ALL_PERMISSIONS] })
    .returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });

  const [unit] = await db
    .insert(units)
    .values({ organizationId: organization.id, code: 'PCS', name: 'Piece' })
    .returning();
  unitId = unit.id;
  const [product] = await db
    .insert(products)
    .values({ organizationId: organization.id, sku: 'E2E-DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id })
    .returning();
  productId = product.id;
  const [customer] = await db
    .insert(customers)
    .values({ organizationId: organization.id, code: 'E2E-CUST', name: 'E2E Customer' })
    .returning();
  customerId = customer.id;

  expect((await request('POST', '/auth/login', {
    email: 'admin@sales-e2e.test',
    password: 'e2e-pass',
  })).status).toBe(200);

  const warehouse = await request('POST', '/warehouses', { code: 'E2E-FG', name: 'Finished Goods' });
  warehouseId = warehouse.payload.id;
  expect((await request('POST', '/stock/opening-balance', {
    productId,
    warehouseId,
    quantity: '10',
    unitCost: '100',
    movementDate: '2026-11-30',
  })).status).toBe(201);
});

afterAll(async () => {
  await app?.close();
});

describe('S6 sales end-to-end workflow', () => {
  it('traces quotation through order, reservation, partial delivery, and fulfillment', async () => {
    const quotation = await request('POST', '/quotations', {
      customerId,
      warehouseId,
      quotationDate: '2026-11-30',
      lines: [{ productId, quantity: '10', unitId, unitPrice: '100' }],
    });
    expect(quotation.status).toBe(201);
    await request('POST', `/quotations/${quotation.payload.id}/submit`);
    await request('POST', `/quotations/${quotation.payload.id}/approve`);
    const converted = await request('POST', `/quotations/${quotation.payload.id}/convert`);
    expect(converted.status).toBe(201);
    const orderId = converted.payload.salesOrderId;

    await request('POST', `/sales-orders/${orderId}/submit`);
    await request('POST', `/sales-orders/${orderId}/approve`);
    expect((await request('POST', `/sales-orders/${orderId}/confirm`)).status).toBe(201);

    let stock = await request('GET', `/stock?productId=${productId}&warehouseId=${warehouseId}`);
    expect(stock.payload[0].onHand).toBe('10.000000');
    expect(stock.payload[0].reserved).toBe('10.000000');
    expect(stock.payload[0].available).toBe('0.000000');

    const detail = await request('GET', `/sales-orders/${orderId}`);
    const lineId = detail.payload.lines[0].id;
    const partial = await request('POST', '/deliveries', {
      salesOrderId: orderId,
      warehouseId,
      deliveryDate: '2026-11-30',
      lines: [{ salesOrderLineId: lineId, quantity: '4' }],
    });
    expect(partial.status).toBe(201);
    expect((await request('POST', `/deliveries/${partial.payload.id}/post`)).status).toBe(201);

    const afterPartial = await request('GET', `/sales-orders/${orderId}`);
    expect(afterPartial.payload.status).toBe('PARTIALLY_FULFILLED');
    expect(afterPartial.payload.lines[0].deliveredQuantity).toBe('4.000000');

    const full = await request('POST', '/deliveries', {
      salesOrderId: orderId,
      warehouseId,
      deliveryDate: '2026-11-30',
      lines: [{ salesOrderLineId: lineId, quantity: '6' }],
    });
    expect(full.status).toBe(201);
    expect((await request('POST', `/deliveries/${full.payload.id}/post`)).status).toBe(201);

    const completed = await request('GET', `/sales-orders/${orderId}`);
    expect(completed.payload.status).toBe('FULFILLED');
    expect(completed.payload.lines[0].remainingQuantity).toBe('0.000000');

    stock = await request('GET', `/stock?productId=${productId}&warehouseId=${warehouseId}`);
    expect(stock.payload[0].onHand).toBe('0.000000');
    expect(stock.payload[0].reserved).toBe('0.000000');

    const ledger = await request('GET', `/stock-movements?productId=${productId}`);
    expect(ledger.payload.filter((movement: { movementType: string }) => movement.movementType === 'sales_issue')).toHaveLength(2);

    expect((await request('POST', `/sales-orders/${orderId}/close`)).status).toBe(201);
    expect((await request('GET', `/sales-orders/${orderId}`)).payload.status).toBe('CLOSED');
  });
});