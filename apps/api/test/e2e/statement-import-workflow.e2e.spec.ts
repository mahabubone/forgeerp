import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { accounts, branches, cashBankAccounts, memberships, membershipRoles, organizations, roles, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { AuditService } from '../../src/modules/access/audit.service';
import { AccountsService } from '../../src/modules/finance/accounts.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { actorFor, resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
let cashBankAccountId: string;
let journalId: string;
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
    .values({ name: 'Stmt E2E Org', businessIdentifier: 'STMT-E2E-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  const [branch] = await db
    .insert(branches)
    .values({ organizationId: organization.id, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' })
    .returning();

  const [user] = await db
    .insert(users)
    .values({ email: 'admin@stmt-e2e.test', passwordHash: await hashPassword('e2e-pass'), fullName: 'Stmt Admin' })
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

  const audit = new AuditService(db);
  const accountsService = new AccountsService(db, audit);
  const journalsService = new JournalsService(db, audit);
  const actor = actorFor(user.id, organization.id, [...ALL_PERMISSIONS], undefined, branch.id);
  await accountsService.createPeriod(organization.id, { code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30' }, actor);
  const accountMap: Record<string, string> = {};
  for (const [code, type] of [['CASH', 'Asset'], ['REV', 'Revenue']] as const) {
    const account = await accountsService.create(organization.id, { code, name: code, accountType: type }, actor);
    accountMap[code] = account.id;
  }
  const [bank] = await db
    .insert(cashBankAccounts)
    .values({ organizationId: organization.id, code: 'BANK1', name: 'Operating', accountType: 'Bank' })
    .returning();
  cashBankAccountId = bank.id;

  const journal = await journalsService.create(organization.id, {
    postingDate: '2026-11-15',
    description: 'Receipt',
    lines: [
      { accountId: accountMap.CASH, debit: '600', credit: '0' },
      { accountId: accountMap.REV, debit: '0', credit: '600' },
    ],
  }, actor);
  await journalsService.post(organization.id, journal.id, actor);
  journalId = journal.id;
  void accounts;

  expect((await request('POST', '/auth/login', { email: 'admin@stmt-e2e.test', password: 'e2e-pass' })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('P3 statement import end-to-end workflow', () => {
  it('imports a statement and matches a line to a posted journal', async () => {
    const created = await request('POST', '/reconciliations', {
      cashBankAccountId,
      openingBalance: '0',
      statementBalance: '600',
    });
    expect(created.status).toBe(201);

    const imported = await request('POST', `/reconciliations/${created.payload.id}/import`, {
      text: 'date,description,amount\n2026-11-15,Receipt,600',
    });
    expect(imported.status).toBe(201);
    expect(imported.payload.imported).toBe(1);
    const lineId = imported.payload.reconciliation.lines[0].id;

    const matched = await request('POST', `/reconciliations/${created.payload.id}/lines/${lineId}/match`, { journalId });
    expect(matched.status).toBe(201);
    expect(matched.payload.status).toBe('RECONCILED');
  });
});