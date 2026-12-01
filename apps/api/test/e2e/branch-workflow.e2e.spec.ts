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
    .values({
      name: 'Branch E2E Org',
      businessIdentifier: 'BRANCH-E2E-ORG',
      baseCurrency: 'BDT',
      timezone: 'Asia/Dhaka',
    })
    .returning();
  await db.insert(branches).values({
    organizationId: organization.id,
    code: 'MAIN',
    name: 'Main',
    isDefault: true,
    status: 'active',
  });

  const [user] = await db
    .insert(users)
    .values({
      email: 'admin@branch-e2e.test',
      passwordHash: await hashPassword('e2e-pass'),
      fullName: 'Branch Admin',
    })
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

  expect((await request('POST', '/auth/login', {
    email: 'admin@branch-e2e.test',
    password: 'e2e-pass',
  })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('P1 branch end-to-end workflow', () => {
  it('creates a branch and a warehouse within the organization', async () => {
    const before = await request('GET', '/branches');
    expect(before.status).toBe(200);
    expect(before.payload).toHaveLength(1);

    const branch = await request('POST', '/branches', { code: 'east', name: 'East Branch' });
    expect(branch.status).toBe(201);
    expect(branch.payload.code).toBe('EAST');

    const warehouse = await request('POST', '/warehouses', { code: 'EWH-E2E', name: 'East WH' });
    expect(warehouse.status).toBe(201);

    const after = await request('GET', '/branches');
    expect(after.payload).toHaveLength(2);
    expect(after.payload.some((b: { code: string }) => b.code === 'EAST')).toBe(true);
  });
});