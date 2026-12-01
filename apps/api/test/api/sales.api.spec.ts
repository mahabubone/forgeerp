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
import { CookieJar, createTestApp } from './helpers';

let app: INestApplication;
let base: string;
let organizationId: string;
let customerId: string;
let productId: string;
let unitId: string;
let warehouseId: string;
let quotationId: string;
let orderId: string;
let orderLineId: string;
const admin = new CookieJar();
const viewer = new CookieJar();

async function request(jar: CookieJar, method: string, path: string, body?: unknown) {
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

async function seedUser(email: string, permissions: string[]) {
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword('sales-pass'), fullName: email })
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
      name: 'Sales API Org',
      businessIdentifier: 'SALES-API-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  organizationId = organization.id;
  await seedUser('admin@sales.test', [...ALL_PERMISSIONS]);
  await seedUser('viewer@sales.test', ['sales.view']);

  const [unit] = await db
    .insert(units)
    .values({ organizationId, code: 'PCS', name: 'Piece' })
    .returning();
  unitId = unit.id;
  const [product] = await db
    .insert(products)
    .values({ organizationId, sku: 'DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id })
    .returning();
  productId = product.id;
  const [customer] = await db
    .insert(customers)
    .values({ organizationId, code: 'CUST', name: 'Customer One' })
    .returning();
  customerId = customer.id;

  await request(admin, 'POST', '/auth/login', { email: 'admin@sales.test', password: 'sales-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@sales.test', password: 'sales-pass' });

  const warehouse = await request(admin, 'POST', '/warehouses', { code: 'FG', name: 'Finished Goods' });
  warehouseId = warehouse.payload.id;
  expect((await request(admin, 'POST', '/stock/opening-balance', {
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

describe('sales API', () => {
  it('creates, approves and converts a quotation with permission checks', async () => {
    expect((await request(viewer, 'POST', '/quotations', {
      customerId,
      warehouseId,
      quotationDate: '2026-11-30',
      lines: [{ productId, quantity: '2', unitId, unitPrice: '150' }],
    })).status).toBe(403);

    const quotation = await request(admin, 'POST', '/quotations', {
      customerId,
      warehouseId,
      quotationDate: '2026-11-30',
      lines: [{ productId, quantity: '2', unitId, unitPrice: '150' }],
    });
    expect(quotation.status).toBe(201);
    quotationId = quotation.payload.id;
    expect((await request(admin, 'POST', `/quotations/${quotationId}/submit`)).status).toBe(201);
    expect((await request(admin, 'POST', `/quotations/${quotationId}/approve`)).status).toBe(201);
    const converted = await request(admin, 'POST', `/quotations/${quotationId}/convert`);
    expect(converted.status).toBe(201);
    expect(converted.payload.salesOrderId).toBeTruthy();
  });

  it('confirms an order and reserves stock, then cancels and releases', async () => {
    const order = await request(admin, 'POST', '/sales-orders', {
      customerId,
      warehouseId,
      orderDate: '2026-11-30',
      lines: [{ productId, quantity: '4', unitId, unitPrice: '100' }],
    });
    expect(order.status).toBe(201);
    orderId = order.payload.id;
    expect((await request(admin, 'POST', `/sales-orders/${orderId}/submit`)).status).toBe(201);
    expect((await request(admin, 'POST', `/sales-orders/${orderId}/approve`)).status).toBe(201);
    expect((await request(admin, 'POST', `/sales-orders/${orderId}/confirm`)).status).toBe(201);

    let stock = await request(admin, 'GET', `/stock?productId=${productId}&warehouseId=${warehouseId}`);
    expect(stock.payload[0].reserved).toBe('4.000000');
    expect(stock.payload[0].available).toBe('6.000000');

    expect((await request(admin, 'POST', `/sales-orders/${orderId}/cancel`, {
      reason: 'customer cancelled',
    })).status).toBe(201);
    stock = await request(admin, 'GET', `/stock?productId=${productId}&warehouseId=${warehouseId}`);
    expect(stock.payload[0].reserved).toBe('0.000000');
  });

  it('delivers partially and fully, rejecting over-delivery', async () => {
    const order = await request(admin, 'POST', '/sales-orders', {
      customerId,
      warehouseId,
      orderDate: '2026-11-30',
      lines: [{ productId, quantity: '10', unitId, unitPrice: '100' }],
    });
    orderId = order.payload.id;
    await request(admin, 'POST', `/sales-orders/${orderId}/submit`);
    await request(admin, 'POST', `/sales-orders/${orderId}/approve`);
    await request(admin, 'POST', `/sales-orders/${orderId}/confirm`);
    const detail = await request(admin, 'GET', `/sales-orders/${orderId}`);
    orderLineId = detail.payload.lines[0].id;

    const partial = await request(admin, 'POST', '/deliveries', {
      salesOrderId: orderId,
      warehouseId,
      deliveryDate: '2026-11-30',
      lines: [{ salesOrderLineId: orderLineId, quantity: '4' }],
    });
    expect(partial.status).toBe(201);
    expect((await request(admin, 'POST', `/deliveries/${partial.payload.id}/post`)).status).toBe(201);
    expect((await request(admin, 'GET', `/sales-orders/${orderId}`)).payload.status).toBe('PARTIALLY_FULFILLED');

    expect((await request(admin, 'POST', '/deliveries', {
      salesOrderId: orderId,
      warehouseId,
      deliveryDate: '2026-11-30',
      lines: [{ salesOrderLineId: orderLineId, quantity: '7' }],
    })).status).toBe(400);

    const full = await request(admin, 'POST', '/deliveries', {
      salesOrderId: orderId,
      warehouseId,
      deliveryDate: '2026-11-30',
      lines: [{ salesOrderLineId: orderLineId, quantity: '6' }],
    });
    expect(full.status).toBe(201);
    expect((await request(admin, 'POST', `/deliveries/${full.payload.id}/post`)).status).toBe(201);
    const completed = await request(admin, 'GET', `/sales-orders/${orderId}`);
    expect(completed.payload.status).toBe('FULFILLED');
    expect(completed.payload.lines[0].deliveredQuantity).toBe('10.000000');
  });
});