import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { branches, memberships, membershipRoles, organizations, roles, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { AuditService } from '../../src/modules/access/audit.service';
import { AccountsService } from '../../src/modules/finance/accounts.service';
import { JournalsService } from '../../src/modules/finance/journals.service';
import { actorFor, resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
let parentId: string;
let childId: string;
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

  const [parent] = await db
    .insert(organizations)
    .values({ name: 'Parent E2E Org', businessIdentifier: 'PARENT-E2E-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  parentId = parent.id;
  await db.insert(branches).values({ organizationId: parentId, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });
  const [child] = await db
    .insert(organizations)
    .values({ name: 'Child E2E Org', businessIdentifier: 'CHILD-E2E-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  childId = child.id;

  const [user] = await db
    .insert(users)
    .values({ email: 'admin@consol-e2e.test', passwordHash: await hashPassword('e2e-pass'), fullName: 'Consol Admin' })
    .returning();
  const [membership] = await db
    .insert(memberships)
    .values({ organizationId: parentId, userId: user.id, status: 'active' })
    .returning();
  const [role] = await db
    .insert(roles)
    .values({ organizationId: parentId, name: 'Owner', permissions: [...ALL_PERMISSIONS] })
    .returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });

  const audit = new AuditService(db);
  const accountsService = new AccountsService(db, audit);
  const journalsService = new JournalsService(db, audit);
  const childActor = actorFor(user.id, childId, [...ALL_PERMISSIONS]);
  await accountsService.createPeriod(childId, { code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30' }, childActor);
  const accountMap: Record<string, string> = {};
  for (const [code, type] of [['CASH', 'Asset'], ['REV', 'Revenue']] as const) {
    const account = await accountsService.create(childId, { code, name: code, accountType: type }, childActor);
    accountMap[code] = account.id;
  }
  const journal = await journalsService.create(childId, {
    postingDate: '2026-11-15',
    description: 'Child receipt',
    lines: [
      { accountId: accountMap.CASH, debit: '100', credit: '0' },
      { accountId: accountMap.REV, debit: '0', credit: '100' },
    ],
  }, childActor);
  await journalsService.post(childId, journal.id, childActor);

  expect((await request('POST', '/auth/login', { email: 'admin@consol-e2e.test', password: 'e2e-pass' })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('P3 consolidation end-to-end workflow', () => {
  it('consolidates a child into a parent group', async () => {
    const group = await request('POST', '/consolidation-groups', { name: 'Group', groupCurrency: 'BDT' });
    expect(group.status).toBe(201);
    await request('POST', `/consolidation-groups/${group.payload.id}/members`, { organizationId: childId });

    const result = await request('GET', `/consolidation-groups/${group.payload.id}/consolidate?fromDate=2026-11-01&toDate=2026-11-30`);
    expect(result.status).toBe(200);
    const cash = result.payload.rows.find((row: { code: string }) => row.code === 'CASH');
    expect(cash.debit).toBe('100.000000');
  });
});