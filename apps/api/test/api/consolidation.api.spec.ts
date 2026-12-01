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
let parentId: string;
let childId: string;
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

async function seedUser(email: string, permissions: string[], organizationId: string) {
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword('consol-pass'), fullName: email })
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

  const [parent] = await db
    .insert(organizations)
    .values({ name: 'Parent API Org', businessIdentifier: 'PARENT-API-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  parentId = parent.id;
  await db.insert(branches).values({ organizationId: parentId, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });
  const [child] = await db
    .insert(organizations)
    .values({ name: 'Child API Org', businessIdentifier: 'CHILD-API-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  childId = child.id;
  await db.insert(branches).values({ organizationId: childId, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });

  await seedUser('admin@consol.test', [...ALL_PERMISSIONS], parentId);
  await seedUser('viewer@consol.test', ['consol.view'], parentId);

  await request(admin, 'POST', '/auth/login', { email: 'admin@consol.test', password: 'consol-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@consol.test', password: 'consol-pass' });
});

afterAll(async () => {
  await app?.close();
});

describe('consolidation API', () => {
  it('rejects group creation without consol.manage', async () => {
    const res = await request(viewer, 'POST', '/consolidation-groups', { name: 'G', groupCurrency: 'BDT' });
    expect(res.status).toBe(403);
  });

  it('creates a group, adds a member, and consolidates', async () => {
    const group = await request(admin, 'POST', '/consolidation-groups', { name: 'Group', groupCurrency: 'BDT' });
    expect(group.status).toBe(201);
    expect(group.payload.groupCurrency).toBe('BDT');

    const member = await request(admin, 'POST', `/consolidation-groups/${group.payload.id}/members`, { organizationId: childId });
    expect(member.status).toBe(201);

    const result = await request(admin, 'GET', `/consolidation-groups/${group.payload.id}/consolidate?fromDate=2026-11-01&toDate=2026-11-30`);
    expect(result.status).toBe(200);
    expect(result.payload.groupCurrency).toBe('BDT');
    expect(Array.isArray(result.payload.rows)).toBe(true);
  });

  it('rejects adding the parent as its own member', async () => {
    const group = await request(admin, 'POST', '/consolidation-groups', { name: 'Group2', groupCurrency: 'BDT' });
    const res = await request(admin, 'POST', `/consolidation-groups/${group.payload.id}/members`, { organizationId: parentId });
    expect(res.status).toBe(400);
  });
});