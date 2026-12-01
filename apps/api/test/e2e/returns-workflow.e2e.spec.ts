import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import {
  accounts,
  accountingPeriods,
  branches,
  creditNotes,
  customers,
  deliveries,
  deliveryLines,
  memberships,
  membershipRoles,
  organizations,
  products,
  roles,
  salesOrderLines,
  salesOrders,
  units,
  users,
  warehouses,
} from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { AuditService } from '../../src/modules/access/audit.service';
import { StockService } from '../../src/modules/inventory/stock.service';
import { actorFor, resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
let organizationId: string;
let customerId: string;
let warehouseId: string;
let productId: string;
let deliveryId: string;
let adminUserId: string;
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
    .values({ name: 'Returns E2E Org', businessIdentifier: 'RETURNS-E2E-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  organizationId = organization.id;
  const [branch] = await db
    .insert(branches)
    .values({ organizationId, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' })
    .returning();

  const [user] = await db
    .insert(users)
    .values({ email: 'admin@returns-e2e.test', passwordHash: await hashPassword('e2e-pass'), fullName: 'Returns Admin' })
    .returning();
  adminUserId = user.id;
  const [membership] = await db
    .insert(memberships)
    .values({ organizationId, userId: user.id, status: 'active' })
    .returning();
  const [role] = await db
    .insert(roles)
    .values({ organizationId, name: 'Owner', permissions: [...ALL_PERMISSIONS] })
    .returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });

  for (const [code, type] of [
    ['CASH', 'Asset'], ['AR', 'Asset'], ['INV', 'Asset'], ['AP', 'Liability'],
    ['EQ', 'Equity'], ['REV', 'Revenue'], ['EXP', 'Expense'], ['TAX', 'Liability'],
  ] as const) {
    await db.insert(accounts).values({ organizationId, code, name: code, accountType: type });
  }
  await db.insert(accountingPeriods).values({
    organizationId, code: '2026-11', startDate: new Date('2026-11-01'), endDate: new Date('2026-11-30'),
  });
  const [warehouse] = await db.insert(warehouses).values({ organizationId, branchId: branch.id, code: 'WH', name: 'Main' }).returning();
  warehouseId = warehouse.id;
  const [unit] = await db.insert(units).values({ organizationId, code: 'PCS', name: 'Piece' }).returning();
  const [product] = await db.insert(products).values({
    organizationId, sku: 'RET-E2E-DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id,
  }).returning();
  productId = product.id;
  const [customer] = await db.insert(customers).values({ organizationId, code: 'CUST', name: 'Customer' }).returning();
  customerId = customer.id;

  const [order] = await db.insert(salesOrders).values({
    organizationId, branchId: branch.id, number: 'SO-E2E-1', customerId, warehouseId,
    orderDate: new Date('2026-11-30'), status: 'CONFIRMED',
  }).returning();
  const [orderLine] = await db.insert(salesOrderLines).values({
    orderId: order.id, productId, quantity: '4', unitId: unit.id, unitPrice: '150', lineTotal: '600',
  }).returning();
  const [delivery] = await db.insert(deliveries).values({
    organizationId, branchId: branch.id, number: 'DN-E2E-1', salesOrderId: order.id, warehouseId,
    deliveryDate: new Date('2026-11-30'), status: 'POSTED', postedAt: new Date(),
  }).returning();
  deliveryId = delivery.id;
  await db.insert(deliveryLines).values({
    deliveryId, salesOrderLineId: orderLine.id, productId, quantity: '4', unitId: unit.id,
  });

  const audit = new AuditService(db);
  const stock = new StockService(db, audit);
  await stock.postOpeningBalance(organizationId, {
    productId, warehouseId, quantity: '10', unitCost: '100', movementDate: '2026-11-30',
  }, actorFor(adminUserId, organizationId, ['inventory.receive']));

  expect((await request('POST', '/auth/login', { email: 'admin@returns-e2e.test', password: 'e2e-pass' })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('P2 returns end-to-end workflow', () => {
  it('posts a customer return that restores stock and issues a credit note', async () => {
    const created = await request('POST', '/customer-returns', {
      customerId,
      warehouseId,
      deliveryId,
      returnDate: '2026-11-30',
      reason: 'Damaged on arrival',
      lines: [{ productId, quantity: '2', unitPrice: '150' }],
    });
    expect(created.status).toBe(201);

    const posted = await request('POST', `/customer-returns/${created.payload.id}/post`);
    expect(posted.status).toBe(201);
    expect(posted.payload.status).toBe('POSTED');

    const stock = await request('GET', `/stock?productId=${productId}&warehouseId=${warehouseId}`);
    expect(stock.payload[0].onHand).toBe('12.000000');

    const [creditNote] = await db.select().from(creditNotes);
    expect(creditNote.total).toBe('300.000000');
    expect(creditNote.status).toBe('POSTED');
  });
});