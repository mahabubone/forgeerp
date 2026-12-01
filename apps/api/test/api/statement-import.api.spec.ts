import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { branches, cashBankAccounts, memberships, membershipRoles, organizations, roles, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';

let app: INestApplication;
let base: string;
let cashBankAccountId: string;
let reconciliationId: string;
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
    .values({ email, passwordHash: await hashPassword('stmt-pass'), fullName: email })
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

let organizationId: string;

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;

  const [organization] = await db
    .insert(organizations)
    .values({ name: 'Stmt API Org', businessIdentifier: 'STMT-API-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  organizationId = organization.id;
  await db.insert(branches).values({ organizationId, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });
  const [bank] = await db
    .insert(cashBankAccounts)
    .values({ organizationId, code: 'BANK1', name: 'Operating', accountType: 'Bank' })
    .returning();
  cashBankAccountId = bank.id;

  await seedUser('admin@stmt.test', [...ALL_PERMISSIONS]);
  await seedUser('viewer@stmt.test', ['finance.view']);

  await request(admin, 'POST', '/auth/login', { email: 'admin@stmt.test', password: 'stmt-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@stmt.test', password: 'stmt-pass' });

  const created2 = await request(admin, 'POST', '/reconciliations', {
    cashBankAccountId,
    openingBalance: '0',
    statementBalance: '1000',
  });
  reconciliationId = created2.payload.id;
});

afterAll(async () => {
  await app?.close();
});

describe('statement import API', () => {
  it('rejects import without finance.manage', async () => {
    const res = await request(viewer, 'POST', `/reconciliations/${reconciliationId}/import`, {
      text: '2026-11-01,Receipt,600',
    });
    expect(res.status).toBe(403);
  });

  it('imports statement lines and reports invalid rows', async () => {
    const res = await request(admin, 'POST', `/reconciliations/${reconciliationId}/import`, {
      text: ['date,description,amount', '2026-11-01,Receipt,600', '2026-11-02,Payment,400', 'bad,date,10'].join('\n'),
    });
    expect(res.status).toBe(201);
    expect(res.payload.imported).toBe(2);
    expect(res.payload.errors.length).toBeGreaterThan(0);
    expect(res.payload.reconciliation.lines).toHaveLength(2);
  });

  it('rejects an empty import payload', async () => {
    const res = await request(admin, 'POST', `/reconciliations/${reconciliationId}/import`, { text: '' });
    expect(res.status).toBe(400);
  });
});