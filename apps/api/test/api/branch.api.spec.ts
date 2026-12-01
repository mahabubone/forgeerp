import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import {
  branches,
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
    .values({ email, passwordHash: await hashPassword('branch-pass'), fullName: email })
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
    .values({
      name: 'Branch API Org',
      businessIdentifier: 'BRANCH-API-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  organizationId = organization.id;
  await db.insert(branches).values({
    organizationId,
    code: 'MAIN',
    name: 'Main',
    isDefault: true,
    status: 'active',
  });
  await seedUser('admin@branch.test', [...ALL_PERMISSIONS]);
  await seedUser('viewer@branch.test', ['org.view', 'inventory.view']);

  await request(admin, 'POST', '/auth/login', { email: 'admin@branch.test', password: 'branch-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@branch.test', password: 'branch-pass' });
});

afterAll(async () => {
  await app?.close();
});

describe('branches API', () => {
  it('lists branches for a viewer', async () => {
    const res = await request(viewer, 'GET', '/branches');
    expect(res.status).toBe(200);
    expect(res.payload.some((b: { code: string }) => b.code === 'MAIN')).toBe(true);
  });

  it('rejects branch creation without org.manage', async () => {
    const res = await request(viewer, 'POST', '/branches', { code: 'EAST', name: 'East' });
    expect(res.status).toBe(403);
  });

  it('creates a branch and rejects duplicate codes', async () => {
    const created = await request(admin, 'POST', '/branches', { code: 'east', name: 'East Branch' });
    expect(created.status).toBe(201);
    expect(created.payload.code).toBe('EAST');

    const duplicate = await request(admin, 'POST', '/branches', { code: 'EAST', name: 'Dup' });
    expect(duplicate.status).toBe(409);
  });

  it('updates a branch status', async () => {
    const created = await request(admin, 'POST', '/branches', { code: 'WEST', name: 'West' });
    const updated = await request(admin, 'PATCH', `/branches/${created.payload.id}`, { status: 'inactive' });
    expect(updated.status).toBe(200);
    expect(updated.payload.status).toBe('inactive');
  });
});