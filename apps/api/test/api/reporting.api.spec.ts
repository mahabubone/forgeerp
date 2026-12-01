import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import {
  accounts,
  accountingPeriods,
  customers,
  memberships,
  membershipRoles,
  organizations,
  products,
  roles,
  units,
  users,
  warehouses,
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
const admin = new CookieJar();
const limited = new CookieJar();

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
  let payload: any;
  try {
    payload = text ? JSON.parse(text) : undefined;
  } catch {
    payload = text;
  }
  return { status: response.status, payload, text };
}

async function seedUser(email: string, permissions: string[]) {
  const [user] = await db.insert(users).values({ email, passwordHash: await hashPassword('reporting-pass'), fullName: email }).returning();
  const [membership] = await db.insert(memberships).values({ organizationId, userId: user.id, status: 'active' }).returning();
  const [role] = await db.insert(roles).values({ organizationId, name: `role-${email}`, permissions }).returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });
}

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;

  const [organization] = await db.insert(organizations).values({
    name: 'Reporting API Org', businessIdentifier: 'REPORT-API-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka',
  }).returning();
  organizationId = organization.id;
  await seedUser('admin@reporting.test', [...ALL_PERMISSIONS]);
  await seedUser('limited@reporting.test', ['sales.view']);

  await db.insert(accountingPeriods).values({
    organizationId, code: '2026-12', startDate: new Date('2026-12-01'), endDate: new Date('2026-12-31'),
  });
  await db.insert(accounts).values({ organizationId, code: 'CASH', name: 'Cash', accountType: 'Asset' });
  await db.insert(accounts).values({ organizationId, code: 'EQ', name: 'Equity', accountType: 'Equity' });
  const [unit] = await db.insert(units).values({ organizationId, code: 'PCS', name: 'Piece' }).returning();
  unitId = unit.id;
  const [product] = await db.insert(products).values({ organizationId, sku: 'DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id }).returning();
  productId = product.id;
  const [customer] = await db.insert(customers).values({ organizationId, code: 'CUST', name: 'Customer' }).returning();
  customerId = customer.id;
  const [warehouse] = await db.insert(warehouses).values({ organizationId, code: 'FG', name: 'Finished Goods', status: 'active' }).returning();
  warehouseId = warehouse.id;

  expect((await request(admin, 'POST', '/auth/login', { email: 'admin@reporting.test', password: 'reporting-pass' })).status).toBe(200);
  expect((await request(limited, 'POST', '/auth/login', { email: 'limited@reporting.test', password: 'reporting-pass' })).status).toBe(200);
  expect((await request(admin, 'POST', '/stock/opening-balance', {
    productId, warehouseId, quantity: '10', unitCost: '50', movementDate: '2026-12-01',
  })).status).toBe(201);
});

afterAll(async () => {
  await app?.close();
});

describe('reporting API', () => {
  it('serves scoped dashboard KPIs and empty periods', async () => {
    const overview = await request(admin, 'GET', '/dashboard/overview?fromDate=2026-12-01&toDate=2026-12-31');
    expect(overview.status).toBe(200);
    expect(overview.payload.kpis.every((kpi: { period: string; scope: string }) => kpi.period && kpi.scope)).toBe(true);
    expect(overview.payload.kpis.find((kpi: { key: string }) => kpi.key === 'inventory_valuation').value).toBe('500.000000');

    const empty = await request(admin, 'GET', '/dashboard/overview?fromDate=2020-01-01&toDate=2020-01-31');
    expect(empty.payload.kpis.every((kpi: { empty: boolean }) => kpi.empty)).toBe(true);
  });

  it('exports scoped CSV reports', async () => {
    const csv = await request(admin, 'GET', '/reports/stock');
    expect(csv.status).toBe(200);
    expect(csv.text).toContain('DESK');
    expect(csv.text).toContain('SKU,Product,Warehouse,On Hand,Reserved,Available');
  });

  it('requires audit.view for organization audit history', async () => {
    expect((await request(limited, 'GET', '/audit')).status).toBe(403);
    const activity = await request(admin, 'GET', '/audit/entities/stock_balance/00000000-0000-4000-8000-000000000000');
    expect([200, 404]).toContain(activity.status);
  });

  it('creates, lists and marks notifications from a sales order event', async () => {
    const before = await request(admin, 'GET', '/notifications/unread-count');
    expect(before.payload).toBeGreaterThanOrEqual(0);

    const order = await request(admin, 'POST', '/sales-orders', {
      customerId,
      warehouseId,
      orderDate: '2026-12-01',
      lines: [{ productId, quantity: '2', unitId, unitPrice: '100' }],
    });
    expect(order.status).toBe(201);
    expect((await request(admin, 'POST', `/sales-orders/${order.payload.id}/submit`)).status).toBe(201);

    const unread = await request(admin, 'GET', '/notifications?unreadOnly=true');
    expect(unread.status).toBe(200);
    expect(unread.payload.length).toBeGreaterThan(0);
    const notification = unread.payload[0];

    expect((await request(admin, 'POST', `/notifications/${notification.id}/read`)).status).toBe(201);
    expect((await request(admin, 'POST', `/notifications/${notification.id}/read`)).status).toBe(201);
    const after = await request(admin, 'GET', '/notifications?unreadOnly=true');
    expect(after.payload.some((item: { id: string }) => item.id === notification.id)).toBe(false);
  });
});
