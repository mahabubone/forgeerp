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
  supplierBills,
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
let accountMap: Record<string, string>;
let periodId: string;
let productId: string;
let unitId: string;
let customerId: string;
let supplierId: string;
let warehouseId: string;
const admin = new CookieJar();

async function request(method: string, path: string, body?: unknown) {
  const headers: Record<string, string> = { ...admin.header() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  admin.capture(response);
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
    .values({ name: 'Finance API Org', businessIdentifier: 'FIN-API-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  organizationId = organization.id;
  const [user] = await db
    .insert(users)
    .values({ email: 'admin@finance.test', passwordHash: await hashPassword('finance-pass'), fullName: 'Accountant' })
    .returning();
  const [membership] = await db.insert(memberships).values({ organizationId, userId: user.id, status: 'active' }).returning();
  const [role] = await db.insert(roles).values({ organizationId, name: 'Owner', permissions: [...ALL_PERMISSIONS] }).returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });

  accountMap = {};
  for (const [code, type] of [
    ['CASH', 'Asset'], ['AR', 'Asset'], ['INV', 'Asset'], ['AP', 'Liability'],
    ['TAX', 'Liability'], ['EQ', 'Equity'], ['REV', 'Revenue'], ['EXP', 'Expense'],
  ] as const) {
    const [account] = await db.insert(accounts).values({ organizationId, code, name: code, accountType: type }).returning();
    accountMap[code] = account.id;
  }
  const [period] = await db.insert(accountingPeriods).values({
    organizationId, code: '2026-11', startDate: new Date('2026-11-01'), endDate: new Date('2026-11-30'),
  }).returning();
  periodId = period.id;
  await db.insert(accountingPeriods).values({
    organizationId, code: '2026-12', startDate: new Date('2026-12-01'), endDate: new Date('2026-12-31'),
  });
  await db.insert(financeSettings).values({
    organizationId, arAccountId: accountMap.AR, revenueAccountId: accountMap.REV, taxAccountId: accountMap.TAX,
    cashAccountId: accountMap.CASH, apAccountId: accountMap.AP, expenseAccountId: accountMap.EXP,
    inventoryAccountId: accountMap.INV,
  });
  const [unit] = await db.insert(units).values({ organizationId, code: 'PCS', name: 'Piece' }).returning();
  unitId = unit.id;
  const [product] = await db.insert(products).values({ organizationId, sku: 'DESK', name: 'Desk', productType: 'Finished Product', baseUnitId: unit.id }).returning();
  productId = product.id;
  const [customer] = await db.insert(customers).values({ organizationId, code: 'CUST', name: 'Customer' }).returning();
  customerId = customer.id;
  const [supplier] = await db.insert(suppliers).values({ organizationId, code: 'SUP', name: 'Supplier' }).returning();
  supplierId = supplier.id;

  expect((await request('POST', '/auth/login', { email: 'admin@finance.test', password: 'finance-pass' })).status).toBe(200);
  const warehouse = await request('POST', '/warehouses', { code: 'FG', name: 'Finished Goods' });
  warehouseId = warehouse.payload.id;
  expect((await request('POST', '/stock/opening-balance', {
    productId, warehouseId, quantity: '20', unitCost: '100', movementDate: '2026-11-30',
  })).status).toBe(201);
});

afterAll(async () => {
  await app?.close();
});

describe('finance API', () => {
  it('posts balanced journals, rejects unbalanced posts, and reverses', async () => {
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
    expect((await request('PATCH', `/journals/${journal.payload.id}`, { description: 'edit' })).status).toBe(400);

    const bad = await request('POST', '/journals', {
      postingDate: '2026-11-15',
      lines: [
        { accountId: accountMap.CASH, debit: '10', credit: '0' },
        { accountId: accountMap.EQ, debit: '0', credit: '9' },
      ],
    });
    expect((await request('POST', `/journals/${bad.payload.id}/post`)).status).toBe(400);

    const reversal = await request('POST', `/journals/${journal.payload.id}/reverse`, { reason: 'correction' });
    expect(reversal.status).toBe(201);
    expect(reversal.payload.reversalOfId).toBe(journal.payload.id);
  });

  it('rejects posting into a closed period', async () => {
    expect((await request('POST', `/accounting-periods/${periodId}/close`)).status).toBe(201);
    const journal = await request('POST', '/journals', {
      postingDate: '2026-11-20',
      lines: [
        { accountId: accountMap.CASH, debit: '5', credit: '0' },
        { accountId: accountMap.EQ, debit: '0', credit: '5' },
      ],
    });
    expect((await request('POST', `/journals/${journal.payload.id}/post`)).status).toBe(400);
    expect((await request('POST', `/accounting-periods/${periodId}/reopen`)).status).toBe(201);
  });

  it('invoices a delivery, allocates a receipt, and reports receivables', async () => {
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
    expect(receipt.status).toBe(201);
    expect((await request('POST', `/customer-receipts/${receipt.payload.id}/post`)).status).toBe(201);

    const balances = await request('GET', '/receivables?asOf=2026-11-30');
    expect(balances.payload[0].balance).toBe('400.000000');
  });

  it('posts a supplier payment and reports payables', async () => {
    await db.insert(supplierBills).values({
      organizationId, number: 'BILL-API-1', supplierId, billDate: new Date('2026-11-30'),
      total: '300', status: 'POSTED', postedAt: new Date(),
    });
    const [bill] = await db.select().from(supplierBills).limit(1);
    const payment = await request('POST', '/supplier-payments', {
      supplierId, paymentDate: '2026-11-30', amount: '100', cashAccountId: accountMap.CASH,
      allocations: [{ billId: bill.id, amount: '100' }],
    });
    expect(payment.status).toBe(201);
    expect((await request('POST', `/supplier-payments/${payment.payload.id}/post`)).status).toBe(201);
    const payable = await request('GET', `/payables/suppliers/${supplierId}?asOf=2026-11-30`);
    expect(payable.payload.balance).toBe('200.000000');
  });

  it('serves reconciled reports', async () => {
    const trialBalance = await request('GET', '/reports/trial-balance?fromDate=2026-11-01&toDate=2026-11-30');
    expect(trialBalance.payload.balanced).toBe(true);
    const ledger = await request('GET', '/reports/general-ledger?fromDate=2026-11-01&toDate=2026-11-30');
    expect(ledger.payload.length).toBeGreaterThan(0);
    const pnl = await request('GET', '/reports/profit-and-loss?fromDate=2026-11-01&toDate=2026-11-30');
    expect(pnl.payload.net).toBeDefined();
    const balanceSheet = await request('GET', '/reports/balance-sheet?asOf=2026-11-30');
    expect(balanceSheet.payload.balanced).toBe(true);
    const valuation = await request('GET', '/reports/inventory-valuation?asOf=2026-11-30');
    expect(valuation.payload.total).toBeDefined();
  });
});
