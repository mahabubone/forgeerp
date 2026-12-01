import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { branches, customers, memberships, membershipRoles, organizations, roles, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';

let app: INestApplication;
let base: string;
let organizationId: string;
let customerId: string;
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
    .values({ email, passwordHash: await hashPassword('r4-pass'), fullName: email })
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
    .values({ name: 'R4 API Org', businessIdentifier: 'R4-API-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  organizationId = organization.id;
  await db.insert(branches).values({ organizationId, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });
  const [customer] = await db.insert(customers).values({ organizationId, code: 'CUST', name: 'Customer' }).returning();
  customerId = customer.id;

  await seedUser('admin@r4.test', [...ALL_PERMISSIONS]);
  await seedUser('viewer@r4.test', ['crm.view', 'hrm.view', 'assets.view']);

  await request(admin, 'POST', '/auth/login', { email: 'admin@r4.test', password: 'r4-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@r4.test', password: 'r4-pass' });
});

afterAll(async () => {
  await app?.close();
});

describe('R4 modules API', () => {
  it('creates a CRM contact and activity and serves the 360 view', async () => {
    expect((await request(viewer, 'POST', '/customer-contacts', { customerId, name: 'X' })).status).toBe(403);
    const contact = await request(admin, 'POST', '/customer-contacts', { customerId, name: 'Jane', role: 'Buyer' });
    expect(contact.status).toBe(201);
    const activity = await request(admin, 'POST', '/customer-activities', { customerId, type: 'call', activityDate: '2026-11-10', summary: 'Hi' });
    expect(activity.status).toBe(201);

    const view = await request(admin, 'GET', `/customers/${customerId}/360`);
    expect(view.status).toBe(200);
    expect(view.payload.contacts).toHaveLength(1);
  });

  it('creates employees and rejects duplicates', async () => {
    expect((await request(viewer, 'POST', '/employees', { code: 'E1', name: 'X' })).status).toBe(403);
    const created = await request(admin, 'POST', '/employees', { code: 'e1', name: 'Alice' });
    expect(created.status).toBe(201);
    expect(created.payload.code).toBe('E1');
    expect((await request(admin, 'POST', '/employees', { code: 'E1', name: 'Dup' })).status).toBe(409);
  });

  it('creates fixed assets for an admin', async () => {
    expect((await request(viewer, 'POST', '/fixed-assets', {})).status).toBe(403);
    const created = await request(admin, 'POST', '/fixed-assets', {
      code: 'a1', name: 'Machine', cost: '1200', acquisitionDate: '2026-11-01', usefulLifeMonths: 12,
    });
    expect(created.status).toBe(201);
    const list = await request(admin, 'GET', '/fixed-assets');
    expect(list.payload).toHaveLength(1);
  });
});