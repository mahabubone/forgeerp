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
let productId: string;
let boardId: string;
let unitId: string;
let sourceWarehouseId: string;
let outputWarehouseId: string;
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
      name: 'Manufacturing E2E Org',
      businessIdentifier: 'MFG-E2E-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  const [user] = await db
    .insert(users)
    .values({
      email: 'admin@mfg-e2e.test',
      passwordHash: await hashPassword('e2e-pass'),
      fullName: 'Production Admin',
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
  const [board] = await db
    .insert(products)
    .values({ organizationId: organization.id, sku: 'E2E-BOARD', name: 'Board', productType: 'Raw Material', baseUnitId: unit.id })
    .returning();
  boardId = board.id;
  const [desk] = await db
    .insert(products)
    .values({ organizationId: organization.id, sku: 'E2E-DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id })
    .returning();
  productId = desk.id;

  expect((await request('POST', '/auth/login', {
    email: 'admin@mfg-e2e.test',
    password: 'e2e-pass',
  })).status).toBe(200);

  const source = await request('POST', '/warehouses', { code: 'E2E-RAW', name: 'Raw Materials' });
  sourceWarehouseId = source.payload.id;
  const output = await request('POST', '/warehouses', { code: 'E2E-FG', name: 'Finished Goods' });
  outputWarehouseId = output.payload.id;

  expect((await request('POST', '/stock/opening-balance', {
    productId: boardId,
    warehouseId: sourceWarehouseId,
    quantity: '100',
    unitCost: '10',
    movementDate: '2026-11-30',
  })).status).toBe(201);
});

afterAll(async () => {
  await app?.close();
});

describe('S5 manufacturing end-to-end workflow', () => {
  it('traces BOM through work order, issue, output, cost, and close', async () => {
    const bom = await request('POST', '/boms', {
      productId,
      components: [{ componentProductId: boardId, quantity: '2', unitId }],
    });
    expect(bom.status).toBe(201);
    expect((await request('POST', `/boms/${bom.payload.id}/activate`)).status).toBe(201);

    const workOrder = await request('POST', '/work-orders', {
      productId,
      bomId: bom.payload.id,
      plannedQuantity: '5',
      sourceWarehouseId,
      outputWarehouseId,
    });
    expect(workOrder.status).toBe(201);
    const workOrderId = workOrder.payload.id;

    expect((await request('POST', `/work-orders/${workOrderId}/release`, {})).status).toBe(201);
    expect((await request('POST', `/work-orders/${workOrderId}/start`)).status).toBe(201);

    const detail = await request('GET', `/work-orders/${workOrderId}`);
    const requirementId = detail.payload.requirements[0].id;
    expect(detail.payload.requirements[0].quantity).toBe('10.000000');

    const issue = await request('POST', `/work-orders/${workOrderId}/material-issues`, {
      warehouseId: sourceWarehouseId,
      issueDate: '2026-11-30',
      lines: [{ requirementId, quantity: '10' }],
    });
    expect(issue.status).toBe(201);

    const consumption = await request('POST', `/work-orders/${workOrderId}/consumption`, {
      requirementId,
      consumedQuantity: '9',
      scrapQuantity: '1',
      scrapReason: 'cutting waste',
    });
    expect(consumption.status).toBe(201);

    expect((await request('POST', `/work-orders/${workOrderId}/outputs`, {
      quantity: '3',
      outputDate: '2026-11-30',
    })).status).toBe(201);
    expect((await request('GET', `/work-orders/${workOrderId}`)).payload.status).toBe('PARTIALLY_COMPLETED');

    expect((await request('POST', `/work-orders/${workOrderId}/outputs`, {
      quantity: '2',
      outputDate: '2026-11-30',
    })).status).toBe(201);

    const completed = await request('GET', `/work-orders/${workOrderId}`);
    expect(completed.payload.status).toBe('COMPLETED');
    expect(completed.payload.completedQuantity).toBe('5.000000');

    const finished = await request('GET', `/stock?productId=${productId}&warehouseId=${outputWarehouseId}`);
    expect(finished.payload[0].onHand).toBe('5.000000');

    const cost = await request('GET', `/work-orders/${workOrderId}/cost`);
    expect(cost.payload.materialCost).toBe('100.000000');

    expect((await request('POST', `/work-orders/${workOrderId}/close`)).status).toBe(201);
    expect((await request('GET', `/work-orders/${workOrderId}`)).payload.status).toBe('CLOSED');

    const ledger = await request('GET', `/stock-movements?productId=${boardId}`);
    expect(ledger.payload.some((movement: { movementType: string }) => movement.movementType === 'production_issue')).toBe(true);
  });
});