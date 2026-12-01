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
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';

let app: INestApplication;
let base: string;
let organizationId: string;
let cashBankAccountId: string;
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
    .values({ email, passwordHash: await hashPassword('findepth-pass'), fullName: email })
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
    .values({ name: 'Finance Depth API Org', businessIdentifier: 'FIN-DEPTH-API', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  organizationId = organization.id;
  await db.insert(branches).values({ organizationId, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });
  const [bank] = await db
    .insert(cashBankAccounts)
    .values({ organizationId, code: 'BANK1', name: 'Operating', accountType: 'Bank' })
    .returning();
  cashBankAccountId = bank.id;

  await seedUser('admin@findepth.test', [...ALL_PERMISSIONS]);
  await seedUser('viewer@findepth.test', ['finance.view']);

  await request(admin, 'POST', '/auth/login', { email: 'admin@findepth.test', password: 'findepth-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@findepth.test', password: 'findepth-pass' });
});

afterAll(async () => {
  await app?.close();
});

describe('finance depth API', () => {
  it('serves a cash-flow statement to a viewer', async () => {
    const res = await request(viewer, 'GET', '/reports/cash-flow?fromDate=2026-11-01&toDate=2026-11-30');
    expect(res.status).toBe(200);
    expect(res.payload.net).toBeDefined();
  });

  it('rejects reconciliation creation without finance.manage', async () => {
    const res = await request(viewer, 'POST', '/reconciliations', {
      cashBankAccountId,
      statementBalance: '1000',
    });
    expect(res.status).toBe(403);
  });

  it('creates a reconciliation and adds a statement line', async () => {
    const created = await request(admin, 'POST', '/reconciliations', {
      cashBankAccountId,
      openingBalance: '0',
      statementBalance: '1000',
    });
    expect(created.status).toBe(201);
    expect(created.payload.status).toBe('OPEN');

    const withLine = await request(admin, 'POST', `/reconciliations/${created.payload.id}/lines`, {
      lineDate: '2026-11-15',
      description: 'Receipt',
      amount: '1000',
    });
    expect(withLine.status).toBe(201);
    expect(withLine.payload.lines).toHaveLength(1);

    const detail = await request(admin, 'GET', `/reconciliations/${created.payload.id}`);
    expect(detail.status).toBe(200);
    expect(detail.payload.cashBankAccountId).toBe(cashBankAccountId);
  });
});