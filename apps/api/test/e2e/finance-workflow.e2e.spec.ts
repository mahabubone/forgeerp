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
} from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
const jar = new CookieJar();
let accountMap: Record<string, string>;
let productId: string;
let unitId: string;
let customerId: string;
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
  return { status: response.status, payload: text ? JSON.parse(text) : undefined };
}

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;

  const [organization] = await db.insert(organizations).values({
    name: 'Finance E2E Org', businessIdentifier: 'FIN-E2E-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka',
  }).returning();
  const [user] = await db.insert(users).values({
    email: 'admin@finance-e2e.test', passwordHash: await hashPassword('e2e-pass'), fullName: 'Accountant',
  }).returning();
  const [membership] = await db.insert(memberships).values({ organizationId: organization.id, userId: user.id, status: 'active' }).returning();
  const [role] = await db.insert(roles).values({ organizationId: organization.id, name: 'Owner', permissions: [...ALL_PERMISSIONS] }).returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });

  accountMap = {};
  for (const [code, type] of [
    ['CASH', 'Asset'], ['AR', 'Asset'], ['INV', 'Asset'], ['AP', 'Liability'],
    ['TAX', 'Liability'], ['EQ', 'Equity'], ['REV', 'Revenue'], ['EXP', 'Expense'],
  ] as const) {
    const [account] = await db.insert(accounts).values({ organizationId: organization.id, code, name: code, accountType: type }).returning();
    accountMap[code] = account.id;
  }
  for (const [code, start, end] of [
    ['2026-11', '2026-11-01', '2026-11-30'],
    ['2026-12', '2026-12-01', '2026-12-31'],
  ]) {
    await db.insert(accountingPeriods).values({
      organizationId: organization.id, code, startDate: new Date(start), endDate: new Date(end),
    });
  }
  await db.insert(financeSettings).values({
    organizationId: organization.id, arAccountId: accountMap.AR, revenueAccountId: accountMap.REV,
    taxAccountId: accountMap.TAX, cashAccountId: accountMap.CASH, apAccountId: accountMap.AP,
    expenseAccountId: accountMap.EXP, inventoryAccountId: accountMap.INV,
  });
  const [unit] = await db.insert(units).values({ organizationId: organization.id, code: 'PCS', name: 'Piece' }).returning();
  unitId = unit.id;
  const [product] = await db.insert(products).values({ organizationId: organization.id, sku: 'E2E-DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id }).returning();
  productId = product.id;
  const [customer] = await db.insert(customers).values({ organizationId: organization.id, code: 'E2E-CUST', name: 'Customer' }).returning();
  customerId = customer.id;
  await db.insert(suppliers).values({ organizationId: organization.id, code: 'E2E-SUP', name: 'Supplier' });

  expect((await request('POST', '/auth/login', { email: 'admin@finance-e2e.test', password: 'e2e-pass' })).status).toBe(200);
  const warehouse = await request('POST', '/warehouses', { code: 'E2E-FG', name: 'Finished Goods' });
  warehouseId = warehouse.payload.id;
  expect((await request('POST', '/stock/opening-balance', {
    productId, warehouseId, quantity: '20', unitCost: '100', movementDate: '2026-11-30',
  })).status).toBe(201);
});

afterAll(async () => {
  await app?.close();
});

describe('S7 finance end-to-end workflow', () => {
  it('posts and reverses journals, invoices and collects payment, then reports', async () => {
    const journal = await request('POST', '/journals', {
      postingDate: '2026-11-15',
      description: 'Opening equity',
      lines: [
        { accountId: accountMap.CASH, debit: '1000', credit: '0' },
        { accountId: accountMap.EQ, debit: '0', credit: '1000' },
      ],
    });
    expect(journal.status).toBe(201);
    expect((await request('POST', `/journals/${journal.payload.id}/post`)).status).toBe(201);

    const order = await request('POST', '/sales-orders', {
      customerId, warehouseId, orderDate: '2026-11-30',
      lines: [{ productId, quantity: '4', unitId, unitPrice: '150' }],
    });
    await request('POST', `/sales-orders/${order.payload.id}/submit`);
    await request('POST', `/sales-orders/${order.payload.id}/approve`);
    await request('POST', `/sales-orders/${order.payload.id}/confirm`);
    const detail = await request('GET', `/sales-orders/${order.payload.id}`);
    const delivery = await request('POST', '/deliveries', {
      salesOrderId: order.payload.id, warehouseId, deliveryDate: '2026-11-30',
      lines: [{ salesOrderLineId: detail.payload.lines[0].id, quantity: '4' }],
    });
    await request('POST', `/deliveries/${delivery.payload.id}/post`);
    const postedDelivery = await request('GET', `/deliveries/${delivery.payload.id}`);

    const invoice = await request('POST', '/sales-invoices', {
      customerId, deliveryId: delivery.payload.id, invoiceDate: '2026-11-30', dueDate: '2026-12-30',
      lines: [{ deliveryLineId: postedDelivery.payload.lines[0].id, quantity: '4', unitPrice: '150' }],
    });
    expect(invoice.status).toBe(201);
    expect((await request('POST', `/sales-invoices/${invoice.payload.id}/post`)).status).toBe(201);

    const receipt = await request('POST', '/customer-receipts', {
      customerId, receiptDate: '2026-11-30', amount: '200', cashAccountId: accountMap.CASH,
      allocations: [{ invoiceId: invoice.payload.id, amount: '200' }],
    });
    expect((await request('POST', `/customer-receipts/${receipt.payload.id}/post`)).status).toBe(201);

    const receivables = await request('GET', '/receivables?asOf=2026-11-30');
    expect(receivables.payload[0].balance).toBe('400.000000');

    const reversal = await request('POST', `/journals/${journal.payload.id}/reverse`, { reason: 'correction' });
    expect(reversal.status).toBe(201);

    const trialBalance = await request('GET', '/reports/trial-balance?fromDate=2026-11-01&toDate=2026-12-31');
    expect(trialBalance.payload.balanced).toBe(true);
    const pnl = await request('GET', '/reports/profit-and-loss?fromDate=2026-11-01&toDate=2026-12-31');
    expect(pnl.payload.net).toBe('600.000000');
    const balanceSheet = await request('GET', '/reports/balance-sheet?asOf=2026-12-31');
    expect(balanceSheet.payload.balanced).toBe(true);
    const valuation = await request('GET', '/reports/inventory-valuation?asOf=2026-11-30');
    expect(valuation.payload.total).toBe('1600.000000');
  });
});
