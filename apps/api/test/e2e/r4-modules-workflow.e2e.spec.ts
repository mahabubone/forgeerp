import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { branches, customers, memberships, membershipRoles, organizations, roles, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
let customerId: string;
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
    .values({ name: 'R4 E2E Org', businessIdentifier: 'R4-E2E-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  await db.insert(branches).values({ organizationId: organization.id, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });
  const [customer] = await db.insert(customers).values({ organizationId: organization.id, code: 'CUST', name: 'Customer' }).returning();
  customerId = customer.id;

  const [user] = await db
    .insert(users)
    .values({ email: 'admin@r4-e2e.test', passwordHash: await hashPassword('e2e-pass'), fullName: 'R4 Admin' })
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

  expect((await request('POST', '/auth/login', { email: 'admin@r4-e2e.test', password: 'e2e-pass' })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('R4 modules end-to-end workflow', () => {
  it('builds a customer 360 from a contact and an activity', async () => {
    await request('POST', '/customer-contacts', { customerId, name: 'Jane' });
    await request('POST', '/customer-activities', { customerId, type: 'call', activityDate: '2026-11-10', summary: 'Hi' });
    const view = await request('GET', `/customers/${customerId}/360`);
    expect(view.status).toBe(200);
    expect(view.payload.contacts).toHaveLength(1);
    expect(view.payload.activities).toHaveLength(1);
  });

  it('creates an employee and a fixed asset', async () => {
    const employee = await request('POST', '/employees', { code: 'E1', name: 'Alice' });
    expect(employee.status).toBe(201);
    const asset = await request('POST', '/fixed-assets', {
      code: 'A1', name: 'Machine', cost: '1200', acquisitionDate: '2026-11-01', usefulLifeMonths: 12,
    });
    expect(asset.status).toBe(201);
  });
});