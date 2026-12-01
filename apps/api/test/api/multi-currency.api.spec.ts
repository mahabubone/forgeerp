import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { branches, memberships, membershipRoles, organizations, roles, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';

let app: INestApplication;
let base: string;
let organizationId: string;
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
    .values({ email, passwordHash: await hashPassword('fx-pass'), fullName: email })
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
    .values({ name: 'FX API Org', businessIdentifier: 'FX-API-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  organizationId = organization.id;
  await db.insert(branches).values({ organizationId, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });
  await seedUser('admin@fx.test', [...ALL_PERMISSIONS]);
  await seedUser('viewer@fx.test', ['finance.view']);

  await request(admin, 'POST', '/auth/login', { email: 'admin@fx.test', password: 'fx-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@fx.test', password: 'fx-pass' });
});

afterAll(async () => {
  await app?.close();
});

describe('multi-currency API', () => {
  it('lists exchange rates for a viewer', async () => {
    const res = await request(viewer, 'GET', '/exchange-rates');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.payload)).toBe(true);
  });

  it('rejects rate creation without org.manage', async () => {
    const res = await request(viewer, 'POST', '/exchange-rates', {
      fromCurrency: 'USD',
      toCurrency: 'BDT',
      rate: '2',
      effectiveDate: '2026-11-01',
    });
    expect(res.status).toBe(403);
  });

  it('creates and updates an exchange rate', async () => {
    const created = await request(admin, 'POST', '/exchange-rates', {
      fromCurrency: 'usd',
      toCurrency: 'bdt',
      rate: '2',
      effectiveDate: '2026-11-01',
    });
    expect(created.status).toBe(201);
    expect(created.payload.fromCurrency).toBe('USD');
    expect(created.payload.rate).toBe('2.000000');

    const updated = await request(admin, 'POST', '/exchange-rates', {
      fromCurrency: 'USD',
      toCurrency: 'BDT',
      rate: '2.5',
      effectiveDate: '2026-11-15',
    });
    expect(updated.status).toBe(201);
    expect(updated.payload.rate).toBe('2.500000');
    expect(updated.payload.id).toBe(created.payload.id);
  });

  it('rejects a non-positive rate', async () => {
    const res = await request(admin, 'POST', '/exchange-rates', {
      fromCurrency: 'EUR',
      toCurrency: 'BDT',
      rate: '0',
      effectiveDate: '2026-11-01',
    });
    expect(res.status).toBe(400);
  });
});