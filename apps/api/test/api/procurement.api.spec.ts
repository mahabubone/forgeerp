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
  suppliers,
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
let supplierId: string;
let warehouseId: string;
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
    .values({ email, passwordHash: await hashPassword('proc-pass'), fullName: email })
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
      name: 'Procurement API Org',
      businessIdentifier: 'PROC-API-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  organizationId = organization.id;
  await seedUser('admin@proc.test', [...ALL_PERMISSIONS]);
  await seedUser('viewer@proc.test', ['procurement.view', 'inventory.view']);

  const [unit] = await db
    .insert(units)
    .values({ organizationId, code: 'PCS', name: 'Piece' })
    .returning();
  unitId = unit.id;
  const [product] = await db
    .insert(products)
    .values({
      organizationId,
      sku: 'PROC-WOOD',
      name: 'Wood board',
      productType: 'Raw Material',
      baseUnitId: unit.id,
    })
    .returning();
  productId = product.id;
  const [supplier] = await db
    .insert(suppliers)
    .values({ organizationId, code: 'PROC-SUP', name: 'Supplier' })
    .returning();
  supplierId = supplier.id;

  await request(admin, 'POST', '/auth/login', { email: 'admin@proc.test', password: 'proc-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@proc.test', password: 'proc-pass' });

  const warehouse = await request(admin, 'POST', '/warehouses', { code: 'PROC-WH', name: 'Raw Warehouse' });
  warehouseId = warehouse.payload.id;
});

afterAll(async () => {
  await app?.close();
});

describe('procurement API', () => {
  it('requires permissions and explicit state transitions', async () => {
    const baseOrder = {
      supplierId,
      warehouseId,
      orderDate: '2026-11-30',
      lines: [{ productId, quantity: '10', unitId, unitPrice: '100' }],
    };
    expect((await request(viewer, 'POST', '/purchase-orders', baseOrder)).status).toBe(403);

    const created = await request(admin, 'POST', '/purchase-orders', baseOrder);
    expect(created.status).toBe(201);
    orderId = created.payload.id;
    expect(created.payload.number).toMatch(/^PO-/);

    expect((await request(admin, 'POST', `/purchase-orders/${orderId}/mark-sent`)).status).toBe(400);
    expect((await request(admin, 'POST', `/purchase-orders/${orderId}/submit`)).status).toBe(201);
    expect((await request(admin, 'POST', `/purchase-orders/${orderId}/approve`)).status).toBe(201);
    expect((await request(admin, 'POST', `/purchase-orders/${orderId}/mark-sent`)).status).toBe(201);

    const detail = await request(admin, 'GET', `/purchase-orders/${orderId}`);
    orderLineId = detail.payload.lines[0].id;
    expect(detail.payload.status).toBe('SENT');
    expect(detail.payload.lines[0].remainingQuantity).toBe('10.000000');
  });

  it('converts an approved requisition to a purchase order', async () => {
    const requisition = await request(admin, 'POST', '/purchase-requisitions', {
      warehouseId,
      lines: [{ productId, quantity: '5', unitId }],
    });
    expect(requisition.status).toBe(201);
    await request(admin, 'POST', `/purchase-requisitions/${requisition.payload.id}/submit`);
    await request(admin, 'POST', `/purchase-requisitions/${requisition.payload.id}/approve`);
    const converted = await request(admin, 'POST', `/purchase-requisitions/${requisition.payload.id}/convert`, {
      supplierId,
      orderDate: '2026-11-30',
    });
    expect(converted.status).toBe(201);
    expect(converted.payload.purchaseOrderId).toBeTruthy();
  });

  it('posts partial receipts and rejects over-receipt', async () => {
    const receipt = await request(admin, 'POST', '/goods-receipts', {
      warehouseId,
      receiptDate: '2026-11-30',
      sourceType: 'purchase_order',
      purchaseOrderId: orderId,
      lines: [{ purchaseOrderLineId: orderLineId, productId, receivedQuantity: '4', acceptedQuantity: '4', rejectedQuantity: '0', unitCost: '100' }],
    });
    expect(receipt.status).toBe(201);
    expect((await request(admin, 'POST', `/goods-receipts/${receipt.payload.id}/post`)).status).toBe(201);

    const detail = await request(admin, 'GET', `/purchase-orders/${orderId}`);
    expect(detail.payload.status).toBe('PARTIALLY_RECEIVED');
    expect(detail.payload.lines[0].remainingQuantity).toBe('6.000000');

    const over = await request(admin, 'POST', '/goods-receipts', {
      warehouseId,
      receiptDate: '2026-11-30',
      sourceType: 'purchase_order',
      purchaseOrderId: orderId,
      lines: [{ purchaseOrderLineId: orderLineId, productId, receivedQuantity: '7', acceptedQuantity: '7', rejectedQuantity: '0', unitCost: '100' }],
    });
    expect((await request(admin, 'POST', `/goods-receipts/${over.payload.id}/post`)).status).toBe(400);
  });

  it('posts goods issues and rejects insufficient stock', async () => {
    const issue = await request(admin, 'POST', '/goods-issues', {
      warehouseId,
      issueDate: '2026-11-30',
      purpose: 'production',
      sourceType: 'work_order',
      sourceReference: 'WO-API',
      lines: [{ productId, quantity: '2' }],
    });
    expect(issue.status).toBe(201);
    expect((await request(admin, 'POST', `/goods-issues/${issue.payload.id}/post`)).status).toBe(201);

    const tooMuch = await request(admin, 'POST', '/goods-issues', {
      warehouseId,
      issueDate: '2026-11-30',
      purpose: 'production',
      sourceType: 'work_order',
      lines: [{ productId, quantity: '99' }],
    });
    expect((await request(admin, 'POST', `/goods-issues/${tooMuch.payload.id}/post`)).status).toBe(400);
  });

  it('matches supplier bills and requires variance acknowledgement', async () => {
    const bill = await request(admin, 'POST', '/supplier-bills', {
      supplierId,
      purchaseOrderId: orderId,
      billDate: '2026-11-30',
      lines: [{ productId, quantity: '10', unitPrice: '110' }],
    });
    expect(bill.status).toBe(201);

    const matching = await request(admin, 'GET', `/supplier-bills/${bill.payload.id}/matching`);
    expect(matching.payload.hasVariance).toBe(true);
    expect(matching.payload.lines[0].quantityVariance).toBe('6.000000');

    expect((await request(admin, 'POST', `/supplier-bills/${bill.payload.id}/post`, {})).status).toBe(400);
    expect((await request(admin, 'POST', `/supplier-bills/${bill.payload.id}/post`, {
      acknowledgeVariance: true,
    })).status).toBe(201);

    const payable = await request(admin, 'GET', `/supplier-bills/suppliers/${supplierId}/payable`);
    expect(payable.payload.amount).toBe('1100.000000');
  });
});
