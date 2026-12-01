import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import {

  branches,
  cashBankAccounts,
  memberships,
  membershipRoles,
  organizations,
  roles,
  users,
} from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { AuditService } from '../../src/modules/access/audit.service';
import { AccountsService } from '../../src/modules/finance/accounts.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { actorFor, resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
let organizationId: string;
let cashBankAccountId: string;
let journalId: string;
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
    .values({ name: 'Finance Depth E2E Org', businessIdentifier: 'FIN-DEPTH-E2E', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  organizationId = organization.id;
  const [branch] = await db
    .insert(branches)
    .values({ organizationId, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' })
    .returning();

  const [user] = await db
    .insert(users)
    .values({ email: 'admin@findepth-e2e.test', passwordHash: await hashPassword('e2e-pass'), fullName: 'Finance Admin' })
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

  const audit = new AuditService(db);
  const accountsService = new AccountsService(db, audit);
  const journalsService = new JournalsService(db, audit);
  const actor = actorFor(adminUserId, organizationId, [...ALL_PERMISSIONS], undefined, branch.id);
  await accountsService.createPeriod(organizationId, { code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30' }, actor);
  const accountMap: Record<string, string> = {};
  for (const [code, type] of [
    ['CASH', 'Asset'], ['REV', 'Revenue'], ['INV', 'Asset'], ['EQ', 'Equity'],
  ] as const) {
    const account = await accountsService.create(organizationId, { code, name: code, accountType: type }, actor);
    accountMap[code] = account.id;
  }
  const [bank] = await db
    .insert(cashBankAccounts)
    .values({ organizationId, code: 'BANK1', name: 'Operating', accountType: 'Bank' })
    .returning();
  cashBankAccountId = bank.id;

  const journal = await journalsService.create(organizationId, {
    postingDate: '2026-11-15',
    description: 'Receipt',
    lines: [
      { accountId: accountMap.CASH, debit: '2500', credit: '0' },
      { accountId: accountMap.REV, debit: '0', credit: '2500' },
    ],
  }, actor);
  await journalsService.post(organizationId, journal.id, actor);
  journalId = journal.id;

  expect((await request('POST', '/auth/login', { email: 'admin@findepth-e2e.test', password: 'e2e-pass' })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('P3 finance depth end-to-end workflow', () => {
  it('reports cash flow and reconciles a cash account to its statement', async () => {
    const statement = await request('GET', '/reports/cash-flow?fromDate=2026-11-01&toDate=2026-11-30');
    expect(statement.status).toBe(200);
    expect(statement.payload.operating).toBe('2500.000000');

    const created = await request('POST', '/reconciliations', {
      cashBankAccountId,
      openingBalance: '0',
      statementBalance: '2500',
    });
    expect(created.status).toBe(201);

    const withLine = await request('POST', `/reconciliations/${created.payload.id}/lines`, {
      lineDate: '2026-11-15',
      description: 'Receipt',
      amount: '2500',
    });
    expect(withLine.status).toBe(201);
    const lineId = withLine.payload.lines[0].id;

    const matched = await request('POST', `/reconciliations/${created.payload.id}/lines/${lineId}/match`, {
      journalId,
    });
    expect(matched.status).toBe(201);
    expect(matched.payload.status).toBe('RECONCILED');
    expect(matched.payload.difference).toBe('0.000000');
  });
});