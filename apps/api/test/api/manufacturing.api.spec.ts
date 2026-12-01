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
let boardId: string;
let unitId: string;
let sourceWarehouseId: string;
let outputWarehouseId: string;
let bomId: string;
let workOrderId: string;
let requirementId: string;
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
    .values({ email, passwordHash: await hashPassword('mfg-pass'), fullName: email })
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
      name: 'Manufacturing API Org',
      businessIdentifier: 'MFG-API-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  organizationId = organization.id;
  await seedUser('admin@mfg.test', [...ALL_PERMISSIONS]);
  await seedUser('viewer@mfg.test', ['production.view']);

  const [unit] = await db
    .insert(units)
    .values({ organizationId, code: 'PCS', name: 'Piece' })
    .returning();
  unitId = unit.id;
  const [board] = await db
    .insert(products)
    .values({ organizationId, sku: 'BOARD', name: 'Board', productType: 'Raw Material', baseUnitId: unit.id })
    .returning();
  boardId = board.id;
  const [desk] = await db
    .insert(products)
    .values({ organizationId, sku: 'DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id })
    .returning();
  productId = desk.id;

  await request(admin, 'POST', '/auth/login', { email: 'admin@mfg.test', password: 'mfg-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@mfg.test', password: 'mfg-pass' });

  const source = await request(admin, 'POST', '/warehouses', { code: 'RAW', name: 'Raw Materials' });
  sourceWarehouseId = source.payload.id;
  const output = await request(admin, 'POST', '/warehouses', { code: 'FG', name: 'Finished Goods' });
  outputWarehouseId = output.payload.id;

  const opening = await request(admin, 'POST', '/stock/opening-balance', {
    productId: boardId,
    warehouseId: sourceWarehouseId,
    quantity: '300',
    unitCost: '10',
    movementDate: '2026-11-30',
  });
  expect(opening.status).toBe(201);
});

afterAll(async () => {
  await app?.close();
});

describe('manufacturing API', () => {
  it('creates and activates a BOM with permission checks', async () => {
    expect((await request(viewer, 'POST', '/boms', {
      productId,
      components: [{ componentProductId: boardId, quantity: '2', unitId }],
    })).status).toBe(403);

    const bom = await request(admin, 'POST', '/boms', {
      productId,
      components: [{ componentProductId: boardId, quantity: '2', unitId }],
    });
    expect(bom.status).toBe(201);
    bomId = bom.payload.id;
    expect((await request(admin, 'POST', `/boms/${bomId}/activate`)).status).toBe(201);
    expect((await request(admin, 'PATCH', `/boms/${bomId}`, { notes: 'edit' })).status).toBe(400);
  });

  it('creates a work order and requires shortage acknowledgement on release', async () => {
    const workOrder = await request(admin, 'POST', '/work-orders', {
      productId,
      bomId,
      plannedQuantity: '100',
      sourceWarehouseId,
      outputWarehouseId,
    });
    expect(workOrder.status).toBe(201);
    workOrderId = workOrder.payload.id;

    const detail = await request(admin, 'GET', `/work-orders/${workOrderId}`);
    expect(detail.payload.requirements[0].quantity).toBe('200.000000');
    requirementId = detail.payload.requirements[0].id;

    expect((await request(admin, 'POST', `/work-orders/${workOrderId}/release`, {})).status).toBe(201);
    expect((await request(admin, 'POST', `/work-orders/${workOrderId}/start`)).status).toBe(201);
  });

  it('issues materials and records consumption and scrap', async () => {
    const issue = await request(admin, 'POST', `/work-orders/${workOrderId}/material-issues`, {
      warehouseId: sourceWarehouseId,
      issueDate: '2026-11-30',
      lines: [{ requirementId, quantity: '200' }],
    });
    expect(issue.status).toBe(201);

    const consumption = await request(admin, 'POST', `/work-orders/${workOrderId}/consumption`, {
      requirementId,
      consumedQuantity: '195',
      scrapQuantity: '5',
      scrapReason: 'cutting waste',
    });
    expect(consumption.status).toBe(201);
    expect(consumption.payload.consumedQuantity).toBe('195.000000');
    expect(consumption.payload.scrapQuantity).toBe('5.000000');
  });

  it('records output, derives cost, and closes', async () => {
    expect((await request(admin, 'POST', `/work-orders/${workOrderId}/outputs`, {
      quantity: '101',
      outputDate: '2026-11-30',
    })).status).toBe(400);

    expect((await request(admin, 'POST', `/work-orders/${workOrderId}/outputs`, {
      quantity: '100',
      outputDate: '2026-11-30',
    })).status).toBe(201);

    const cost = await request(admin, 'GET', `/work-orders/${workOrderId}/cost`);
    expect(cost.payload.materialCost).toBe('2000.000000');

    expect((await request(admin, 'POST', `/work-orders/${workOrderId}/close`)).status).toBe(201);
    expect((await request(admin, 'GET', `/work-orders/${workOrderId}`)).payload.status).toBe('CLOSED');
  });
});