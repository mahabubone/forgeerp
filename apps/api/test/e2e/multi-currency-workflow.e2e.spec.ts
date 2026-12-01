import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { branches, memberships, membershipRoles, organizations, roles, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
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
    .values({ name: 'FX E2E Org', businessIdentifier: 'FX-E2E-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  await db.insert(branches).values({ organizationId: organization.id, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });

  const [user] = await db
    .insert(users)
    .values({ email: 'admin@fx-e2e.test', passwordHash: await hashPassword('e2e-pass'), fullName: 'FX Admin' })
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

  expect((await request('POST', '/auth/login', { email: 'admin@fx-e2e.test', password: 'e2e-pass' })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('P3 multi-currency end-to-end workflow', () => {
  it('records an exchange rate and lists it', async () => {
    const created = await request('POST', '/exchange-rates', {
      fromCurrency: 'USD',
      toCurrency: 'BDT',
      rate: '2',
      effectiveDate: '2026-11-01',
    });
    expect(created.status).toBe(201);
    expect(created.payload.rate).toBe('2.000000');

    const list = await request('GET', '/exchange-rates');
    expect(list.payload.some((r: { fromCurrency: string }) => r.fromCurrency === 'USD')).toBe(true);
  });
});