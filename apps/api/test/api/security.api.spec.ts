import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { branches, customers, memberships, membershipRoles, organizations, roles, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';

let app: INestApplication;
let base: string;
let orgB: string;
let customerB: string;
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

async function seedOrg(name: string, identifier: string, email: string) {
  const [organization] = await db
    .insert(organizations)
    .values({ name, businessIdentifier: identifier, baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  await db.insert(branches).values({ organizationId: organization.id, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword('security-pass'), fullName: email })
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
  return organization.id;
}

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;

  await seedOrg('Security Org A', 'SEC-A-ORG', 'admin@seca.test');
  orgB = await seedOrg('Security Org B', 'SEC-B-ORG', 'admin@secb.test');
  const [customer] = await db
    .insert(customers)
    .values({ organizationId: orgB, code: 'B-CUST', name: 'Org B Customer' })
    .returning();
  customerB = customer.id;

  expect((await request('POST', '/auth/login', { email: 'admin@seca.test', password: 'security-pass' })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('API security', () => {
  it('rejects invalid credentials without leaking which field failed', async () => {
    const res = await request('POST', '/auth/login', { email: 'admin@seca.test', password: 'wrong' });
    expect(res.status).toBe(401);
    expect(JSON.stringify(res.payload)).not.toContain('password');
  });

  it('does not expose another organization’s record by id', async () => {
    const res = await request('GET', `/customers/${customerB}`);
    expect(res.status).toBe(404);
    expect(res.payload).not.toHaveProperty('code', 'B-CUST');
  });

  it('rejects requests after logout', async () => {
    expect((await request('GET', '/auth/me')).status).toBe(200);
    expect((await request('POST', '/auth/logout')).status).toBe(200);
    expect((await request('GET', '/auth/me')).status).toBe(401);
  });

  it('does not accept a client-supplied organization id as proof of access', async () => {
    await request('POST', '/auth/login', { email: 'admin@seca.test', password: 'security-pass' });
    const res = await request('GET', `/customers?organizationId=${orgB}`);
    expect(res.status).toBe(200);
    expect(res.payload.some((c: { organizationId?: string }) => c.organizationId === orgB)).toBe(false);
  });

  it('does not allow user administration across organizations and validates confirmation', async () => {
    await request('POST', '/auth/login', { email: 'admin@seca.test', password: 'security-pass' });
    const [otherUser] = await db.select().from(users).where(eq(users.email, 'admin@secb.test')).limit(1);
    expect((await request('GET', `/users/${otherUser.id}/export`)).status).toBe(404);
    expect((await request('POST', `/users/${otherUser.id}/delete`, { confirm: false })).status).toBe(400);
    expect((await request('POST', `/users/${otherUser.id}/delete`, { confirm: true })).status).toBe(404);
  });
});