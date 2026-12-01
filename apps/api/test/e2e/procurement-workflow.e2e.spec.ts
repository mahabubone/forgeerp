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
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
let productId: string;
let unitId: string;
let supplierId: string;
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
      name: 'Procurement E2E Org',
      businessIdentifier: 'PROC-E2E-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  const [user] = await db
    .insert(users)
    .values({
      email: 'admin@proc-e2e.test',
      passwordHash: await hashPassword('e2e-pass'),
      fullName: 'Procurement Admin',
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
    .values({
      organizationId: organization.id,
      sku: 'E2E-WOOD',
      name: 'Wood board',
      productType: 'Raw Material',
      baseUnitId: unit.id,
      purchasePrice: '100',
    })
    .returning();
  productId = product.id;
  const [supplier] = await db
    .insert(suppliers)
    .values({ organizationId: organization.id, code: 'E2E-SUP', name: 'E2E Supplier' })
    .returning();
  supplierId = supplier.id;

  expect((await request('POST', '/auth/login', {
    email: 'admin@proc-e2e.test',
    password: 'e2e-pass',
  })).status).toBe(200);

  const warehouse = await request('POST', '/warehouses', { code: 'E2E-RAW', name: 'Raw Materials' });
  warehouseId = warehouse.payload.id;
});

afterAll(async () => {
  await app?.close();
});

describe('S4 procurement end-to-end workflow', () => {
  it('traces requisition through order, receipt, bill, and issue', async () => {
    const requisition = await request('POST', '/purchase-requisitions', {
      warehouseId,
      lines: [{ productId, quantity: '10', unitId }],
    });
    expect(requisition.status).toBe(201);
    await request('POST', `/purchase-requisitions/${requisition.payload.id}/submit`);
    await request('POST', `/purchase-requisitions/${requisition.payload.id}/approve`);
    const converted = await request('POST', `/purchase-requisitions/${requisition.payload.id}/convert`, {
      supplierId,
      orderDate: '2026-11-30',
    });
    expect(converted.status).toBe(201);
    const orderId = converted.payload.purchaseOrderId;

    await request('POST', `/purchase-orders/${orderId}/submit`);
    await request('POST', `/purchase-orders/${orderId}/approve`);
    await request('POST', `/purchase-orders/${orderId}/mark-sent`);
    expect((await request('GET', `/purchase-orders/${orderId}`)).payload.status).toBe('SENT');

    const order = await request('GET', `/purchase-orders/${orderId}`);
    const orderLineId = order.payload.lines[0].id;
    const receipt = await request('POST', '/goods-receipts', {
      warehouseId,
      receiptDate: '2026-11-30',
      sourceType: 'purchase_order',
      purchaseOrderId: orderId,
      lines: [{ purchaseOrderLineId: orderLineId, productId, receivedQuantity: '6', acceptedQuantity: '6', rejectedQuantity: '0', unitCost: '100' }],
    });
    expect(receipt.status).toBe(201);
    expect((await request('POST', `/goods-receipts/${receipt.payload.id}/post`)).status).toBe(201);

    const afterReceipt = await request('GET', `/purchase-orders/${orderId}`);
    expect(afterReceipt.payload.status).toBe('PARTIALLY_RECEIVED');
    expect(afterReceipt.payload.lines[0].remainingQuantity).toBe('4.000000');

    const stock = await request('GET', `/stock?productId=${productId}&warehouseId=${warehouseId}`);
    expect(stock.payload[0].onHand).toBe('6.000000');

    const bill = await request('POST', '/supplier-bills', {
      supplierId,
      purchaseOrderId: orderId,
      billDate: '2026-11-30',
      lines: [{ productId, quantity: '6', unitPrice: '100' }],
    });
    expect(bill.status).toBe(201);
    const matching = await request('GET', `/supplier-bills/${bill.payload.id}/matching`);
    expect(matching.payload.hasVariance).toBe(false);
    expect((await request('POST', `/supplier-bills/${bill.payload.id}/post`, {})).status).toBe(201);

    const payable = await request('GET', `/supplier-bills/suppliers/${supplierId}/payable`);
    expect(payable.payload.amount).toBe('600.000000');

    const issue = await request('POST', '/goods-issues', {
      warehouseId,
      issueDate: '2026-11-30',
      purpose: 'production',
      sourceType: 'work_order',
      sourceReference: 'E2E-WO-1',
      lines: [{ productId, quantity: '2' }],
    });
    expect((await request('POST', `/goods-issues/${issue.payload.id}/post`)).status).toBe(201);

    const afterIssue = await request('GET', `/stock?productId=${productId}&warehouseId=${warehouseId}`);
    expect(afterIssue.payload[0].onHand).toBe('4.000000');

    const ledger = await request('GET', `/stock-movements?productId=${productId}`);
    expect(ledger.payload).toHaveLength(2);
    expect(ledger.payload.map((movement: { sourceReference: string }) => movement.sourceReference)).toEqual(
      expect.arrayContaining(['E2E-WO-1']),
    );
  });
});
