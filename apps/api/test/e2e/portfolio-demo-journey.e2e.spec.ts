import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import {
  accounts,
  accountingPeriods,
  customers,
  financeSettings,
  memberships,
  membershipRoles,
  organizations,
  products,
  roles,
  suppliers,
  units,
  users,
  warehouses,
} from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
const jar = new CookieJar();
const ids: Record<string, string> = {};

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
      name: 'Northstar Demo Journey',
      businessIdentifier: 'NORTHSTAR-JOURNEY',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  const [user] = await db
    .insert(users)
    .values({
      email: 'journey@northstar.test',
      passwordHash: await hashPassword('Journey!123'),
      fullName: 'Demo Administrator',
    })
    .returning();
  const [membership] = await db
    .insert(memberships)
    .values({ organizationId: organization.id, userId: user.id, status: 'active' })
    .returning();
  const [role] = await db
    .insert(roles)
    .values({ organizationId: organization.id, name: 'Demo Administrator', permissions: [...ALL_PERMISSIONS] })
    .returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });

  const accountRows = await db
    .insert(accounts)
    .values(
      [
        ['CASH', 'Asset'],
        ['AR', 'Asset'],
        ['INV', 'Asset'],
        ['AP', 'Liability'],
        ['REV', 'Revenue'],
        ['EXP', 'Expense'],
        ['EQ', 'Equity'],
      ].map(([code, accountType]) => ({
        organizationId: organization.id,
        code,
        name: code,
        accountType,
      })),
    )
    .returning();
  const byCode = new Map(accountRows.map((row) => [row.code, row.id]));
  await db.insert(financeSettings).values({
    organizationId: organization.id,
    arAccountId: byCode.get('AR')!,
    revenueAccountId: byCode.get('REV')!,
    cashAccountId: byCode.get('CASH')!,
    apAccountId: byCode.get('AP')!,
    inventoryAccountId: byCode.get('INV')!,
    expenseAccountId: byCode.get('EXP')!,
  });
  await db.insert(accountingPeriods).values({
    organizationId: organization.id,
    code: '2026-12',
    startDate: new Date('2026-12-01'),
    endDate: new Date('2026-12-31'),
  });

  const [unit] = await db
    .insert(units)
    .values({ organizationId: organization.id, code: 'PCS', name: 'Piece' })
    .returning();
  const [raw] = await db
    .insert(products)
    .values({ organizationId: organization.id, sku: 'RAW-BOARD', name: 'Wooden board', productType: 'Raw Material', baseUnitId: unit.id })
    .returning();
  const [finished] = await db
    .insert(products)
    .values({ organizationId: organization.id, sku: 'FG-DESK', name: 'Office Desk', productType: 'Finished Product', baseUnitId: unit.id })
    .returning();
  const [warehouse] = await db
    .insert(warehouses)
    .values({ organizationId: organization.id, code: 'MAIN', name: 'Main Warehouse' })
    .returning();
  const [supplier] = await db
    .insert(suppliers)
    .values({ organizationId: organization.id, code: 'SUP-1', name: 'Fictional Timber Supplier' })
    .returning();
  const [customer] = await db
    .insert(customers)
    .values({ organizationId: organization.id, code: 'CUST-1', name: 'Fictional Customer' })
    .returning();

  Object.assign(ids, {
    unitId: unit.id,
    rawId: raw.id,
    finishedId: finished.id,
    warehouseId: warehouse.id,
    supplierId: supplier.id,
    customerId: customer.id,
    cashAccountId: byCode.get('CASH')!,
  });

  expect((await request('POST', '/auth/login', { email: 'journey@northstar.test', password: 'Journey!123' })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('portfolio demo journey (API E2E)', () => {
  it('procures, manufactures, sells, collects simulated payment and reports reconciled results', async () => {
    // 1. Procure & receive
    const po = await request('POST', '/purchase-orders', {
      supplierId: ids.supplierId,
      warehouseId: ids.warehouseId,
      orderDate: '2026-12-01',
      expectedDate: '2026-12-05',
      lines: [{ productId: ids.rawId, quantity: '20', unitId: ids.unitId, unitPrice: '10' }],
    });
    expect(po.status).toBe(201);
    expect((await request('POST', `/purchase-orders/${po.payload.id}/submit`)).status).toBeLessThan(300);
    expect((await request('POST', `/purchase-orders/${po.payload.id}/approve`)).status).toBeLessThan(300);
    const poDetail = await request('GET', `/purchase-orders/${po.payload.id}`);
    const grn = await request('POST', '/goods-receipts', {
      warehouseId: ids.warehouseId,
      receiptDate: '2026-12-05',
      sourceType: 'purchase_order',
      purchaseOrderId: po.payload.id,
      lines: [
        {
          purchaseOrderLineId: poDetail.payload.lines[0].id,
          productId: ids.rawId,
          receivedQuantity: '20',
          acceptedQuantity: '20',
          rejectedQuantity: '0',
          unitCost: '10',
        },
      ],
    });
    expect(grn.status).toBe(201);
    expect((await request('POST', `/goods-receipts/${grn.payload.id}/post`)).status).toBeLessThan(300);
    let stock = await request('GET', `/stock?productId=${ids.rawId}&warehouseId=${ids.warehouseId}`);
    expect(stock.payload[0].onHand).toBe('20.000000');

    // 2. Manufacture
    const bom = await request('POST', '/boms', {
      productId: ids.finishedId,
      components: [{ componentProductId: ids.rawId, quantity: '2', unitId: ids.unitId }],
    });
    expect(bom.status).toBe(201);
    expect((await request('POST', `/boms/${bom.payload.id}/activate`)).status).toBeLessThan(300);
    const wo = await request('POST', '/work-orders', {
      productId: ids.finishedId,
      bomId: bom.payload.id,
      plannedQuantity: '5',
      sourceWarehouseId: ids.warehouseId,
      outputWarehouseId: ids.warehouseId,
      plannedStartDate: '2026-12-06',
      dueDate: '2026-12-10',
    });
    expect(wo.status).toBe(201);
    expect((await request('POST', `/work-orders/${wo.payload.id}/release`)).status).toBeLessThan(300);
    expect((await request('POST', `/work-orders/${wo.payload.id}/start`)).status).toBeLessThan(300);
    const woDetail = await request('GET', `/work-orders/${wo.payload.id}`);
    const requirementId = woDetail.payload.requirements.find(
      (r: { componentProductId: string }) => r.componentProductId === ids.rawId,
    ).id;
    const issue = await request('POST', `/work-orders/${wo.payload.id}/material-issues`, {
      warehouseId: ids.warehouseId,
      issueDate: '2026-12-07',
      lines: [{ requirementId, quantity: '10' }],
    });
    expect(issue.status).toBe(201);
    expect((await request('POST', `/work-orders/${wo.payload.id}/outputs`, { quantity: '5', outputDate: '2026-12-08' })).status).toBe(201);
    stock = await request('GET', `/stock?productId=${ids.rawId}&warehouseId=${ids.warehouseId}`);
    expect(stock.payload[0].onHand).toBe('10.000000');
    const fgStock = await request('GET', `/stock?productId=${ids.finishedId}&warehouseId=${ids.warehouseId}`);
    expect(fgStock.payload[0].onHand).toBe('5.000000');
    expect(fgStock.payload[0].averageCost).toBe('20.000000');

    // 3. Sell & deliver
    const so = await request('POST', '/sales-orders', {
      customerId: ids.customerId,
      warehouseId: ids.warehouseId,
      orderDate: '2026-12-09',
      lines: [{ productId: ids.finishedId, quantity: '3', unitId: ids.unitId, unitPrice: '150' }],
    });
    expect(so.status).toBe(201);
    expect((await request('POST', `/sales-orders/${so.payload.id}/submit`)).status).toBeLessThan(300);
    expect((await request('POST', `/sales-orders/${so.payload.id}/approve`)).status).toBeLessThan(300);
    expect((await request('POST', `/sales-orders/${so.payload.id}/confirm`)).status).toBeLessThan(300);
    const soDetail = await request('GET', `/sales-orders/${so.payload.id}`);
    const delivery = await request('POST', '/deliveries', {
      salesOrderId: so.payload.id,
      warehouseId: ids.warehouseId,
      deliveryDate: '2026-12-10',
      lines: [{ salesOrderLineId: soDetail.payload.lines[0].id, quantity: '3' }],
    });
    expect(delivery.status).toBe(201);
    expect((await request('POST', `/deliveries/${delivery.payload.id}/post`)).status).toBeLessThan(300);

    // 4. Invoice
    const deliveryDetail = await request('GET', `/deliveries/${delivery.payload.id}`);
    const invoice = await request('POST', '/sales-invoices', {
      customerId: ids.customerId,
      deliveryId: delivery.payload.id,
      invoiceDate: '2026-12-11',
      dueDate: '2026-12-31',
      lines: [{ deliveryLineId: deliveryDetail.payload.lines[0].id, quantity: '3', unitPrice: '150' }],
    });
    expect(invoice.status).toBe(201);
    expect((await request('POST', `/sales-invoices/${invoice.payload.id}/post`)).status).toBeLessThan(300);
    expect(invoice.payload.total).toBe('450.000000');

    // 5. Simulated payment collection
    const payment = await request('POST', '/integrations/payment-requests', {
      invoiceId: invoice.payload.id,
      amount: '450',
      currency: 'BDT',
      scenario: 'success',
      idempotencyKey: 'journey-payment-001',
    });
    expect(payment.status).toBe(201);
    expect(payment.payload.status).toBe('SUCCEEDED');
    expect(payment.payload.receiptId).toBeTruthy();
    const receivables = await request('GET', '/receivables');
    expect(receivables.payload.every((row: { balance: string }) => row.balance === '0.000000')).toBe(true);

    // 6. Inspect reports and audit evidence
    const trialBalance = await request('GET', '/reports/trial-balance');
    expect(trialBalance.status).toBe(200);
    expect(trialBalance.payload.balanced).toBe(true);
    const overview = await request('GET', '/dashboard/overview');
    expect(overview.status).toBe(200);
    expect(overview.payload.kpis.length).toBeGreaterThan(0);
    const audit = await request('GET', '/audit');
    expect(audit.status).toBe(200);
    expect(audit.payload.some((e: { action: string }) => e.action === 'integrations.payment_settled')).toBe(true);
  });
});
