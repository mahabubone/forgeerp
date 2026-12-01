import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import {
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
const adminJar = new CookieJar();
const warehouseJar = new CookieJar();

async function request(
  jar: CookieJar,
  method: string,
  path: string,
  body?: unknown,
  authenticated = true,
): Promise<{ status: number; payload: any }> {
  const headers: Record<string, string> = { ...(authenticated ? jar.header() : {}) };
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

async function seedUser(email: string, roleName: string, permissions: string[]) {
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword('test-pass'), fullName: roleName })
    .returning();
  const [membership] = await db
    .insert(memberships)
    .values({ organizationId: organization.id, userId: user.id, status: 'active' })
    .returning();
  const [role] = await db
    .insert(roles)
    .values({ organizationId: organization.id, name: roleName, permissions })
    .returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });
  return user;
}

let organization: typeof organizations.$inferSelect;

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;

  [organization] = await db
    .insert(organizations)
    .values({
      name: 'API Test Org',
      businessIdentifier: 'API-TEST-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  await seedUser('admin@api.test', 'Owner', [...ALL_PERMISSIONS]);
  await seedUser('warehouse@api.test', 'Warehouse', ['product.view', 'inventory.view']);

  expect((await request(adminJar, 'POST', '/auth/login', {
    email: 'admin@api.test',
    password: 'test-pass',
  })).status).toBe(200);
  expect((await request(warehouseJar, 'POST', '/auth/login', {
    email: 'warehouse@api.test',
    password: 'test-pass',
  })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('API validation and authorization', () => {
  it('rejects unauthenticated requests', async () => {
    const result = await request(adminJar, 'GET', '/products', undefined, false);
    expect(result.status).toBe(401);
  });

  it('returns a generic error for invalid credentials', async () => {
    const result = await request(new CookieJar(), 'POST', '/auth/login', {
      email: 'admin@api.test',
      password: 'wrong-pass',
    });
    expect(result.status).toBe(401);
    expect(result.payload.message).toBe('Invalid credentials');
  });

  it('returns the active organization permission set from /auth/me', async () => {
    const result = await request(adminJar, 'GET', '/auth/me');
    expect(result.status).toBe(200);
    expect(result.payload.permissions).toContain('product.manage');
    expect(result.payload.activeOrganizationId).toBe(organization.id);
  });

  it('denies catalog mutations to a Warehouse user', async () => {
    const result = await request(warehouseJar, 'POST', '/units', {
      code: 'NOPE',
      name: 'Not allowed',
    });
    expect(result.status).toBe(403);
  });

  it('validates request bodies at the API boundary', async () => {
    const result = await request(adminJar, 'POST', '/units', { code: 'INVALID' });
    expect(result.status).toBe(400);
  });

  it('maps unique violations to 409', async () => {
    const first = await request(adminJar, 'POST', '/units', {
      code: 'API-UNIT',
      name: 'API Unit',
    });
    expect(first.status).toBe(201);
    const duplicate = await request(adminJar, 'POST', '/units', {
      code: 'API-UNIT',
      name: 'Duplicate',
    });
    expect(duplicate.status).toBe(409);
  });

  it('projects sensitive partner fields at the API boundary', async () => {
    const customer = await request(adminJar, 'POST', '/customers', {
      code: 'API-CUST',
      name: 'API Customer',
      creditLimit: '1000',
    });
    expect(customer.status).toBe(201);
    expect(customer.payload.creditLimit).toBeDefined();

    const warehouseView = await request(warehouseJar, 'GET', `/customers/${customer.payload.id}`);
    expect(warehouseView.status).toBe(403);
  });
});
