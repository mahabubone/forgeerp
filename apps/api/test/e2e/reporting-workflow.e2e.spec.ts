import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { accountingPeriods, customers, memberships, membershipRoles, organizations, products, roles, units, users, warehouses } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
const jar = new CookieJar();
let customerId: string;
let productId: string;
let unitId: string;
let warehouseId: string;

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
  let payload: any;
  try { payload = text ? JSON.parse(text) : undefined; } catch { payload = text; }
  return { status: response.status, payload, text };
}

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;

  const [organization] = await db.insert(organizations).values({
    name: 'Reporting E2E Org', businessIdentifier: 'REPORT-E2E-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka',
  }).returning();
  const [user] = await db.insert(users).values({
    email: 'admin@reporting-e2e.test', passwordHash: await hashPassword('e2e-pass'), fullName: 'User',
  }).returning();
  const [membership] = await db.insert(memberships).values({ organizationId: organization.id, userId: user.id, status: 'active' }).returning();
  const [role] = await db.insert(roles).values({ organizationId: organization.id, name: 'Owner', permissions: [...ALL_PERMISSIONS] }).returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });

  await db.insert(accountingPeriods).values({
    organizationId: organization.id, code: '2026-12', startDate: new Date('2026-12-01'), endDate: new Date('2026-12-31'),
  });
  const [unit] = await db.insert(units).values({ organizationId: organization.id, code: 'PCS', name: 'Piece' }).returning();
  unitId = unit.id;
  const [product] = await db.insert(products).values({ organizationId: organization.id, sku: 'E2E-DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id }).returning();
  productId = product.id;
  const [customer] = await db.insert(customers).values({ organizationId: organization.id, code: 'E2E-CUST', name: 'Customer' }).returning();
  customerId = customer.id;
  const [warehouse] = await db.insert(warehouses).values({ organizationId: organization.id, code: 'E2E-FG', name: 'Finished Goods', status: 'active' }).returning();
  warehouseId = warehouse.id;

  expect((await request('POST', '/auth/login', { email: 'admin@reporting-e2e.test', password: 'e2e-pass' })).status).toBe(200);
  expect((await request('POST', '/stock/opening-balance', {
    productId, warehouseId, quantity: '10', unitCost: '50', movementDate: '2026-12-01',
  })).status).toBe(201);
});

afterAll(async () => {
  await app?.close();
});

describe('S8 reporting end-to-end workflow', () => {
  it('shows dashboard KPIs, exports CSV, triggers a notification and exposes audit history', async () => {
    const overview = await request('GET', '/dashboard/overview?fromDate=2026-12-01&toDate=2026-12-31');
    expect(overview.status).toBe(200);
    expect(overview.payload.kpis.find((kpi: { key: string }) => kpi.key === 'inventory_valuation').value).toBe('500.000000');

    const csv = await request('GET', '/reports/stock');
    expect(csv.status).toBe(200);
    expect(csv.text).toContain('E2E-DESK');

    const order = await request('POST', '/sales-orders', {
      customerId, warehouseId, orderDate: '2026-12-01',
      lines: [{ productId, quantity: '2', unitId, unitPrice: '100' }],
    });
    expect(order.status).toBe(201);
    expect((await request('POST', `/sales-orders/${order.payload.id}/submit`)).status).toBe(201);

    const unread = await request('GET', '/notifications?unreadOnly=true');
    expect(unread.payload.length).toBeGreaterThan(0);
    const notification = unread.payload[0];
    expect(notification.entityType).toBe('sales_order');
    expect((await request('POST', `/notifications/${notification.id}/read`)).status).toBe(201);

    const audit = await request('GET', '/audit?entityType=sales_order');
    expect(audit.status).toBe(200);
    expect(audit.payload.length).toBeGreaterThan(0);

    const activity = await request('GET', `/audit/entities/sales_order/${order.payload.id}`);
    expect(activity.status).toBe(200);
    expect(activity.payload.length).toBeGreaterThan(0);
  });
});