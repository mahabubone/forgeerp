import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';

let app: INestApplication;
let base: string;
const jar = new CookieJar();

async function request(method: string, path: string, body?: unknown) {
  const headers: Record<string, string> = { ...jar.header() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  jar.capture(response);
  const text = await response.text();
  return { status: response.status, payload: text ? JSON.parse(text) : undefined };
}

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;
  const schema = await import('../../src/db/schema');
  const [organization] = await db.insert(schema.organizations).values({ name: 'MFA API Org', businessIdentifier: 'MFA-API', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' }).returning();
  const [user] = await db.insert(users).values({ email: 'mfa@api.test', passwordHash: await hashPassword('Password!123'), fullName: 'MFA' }).returning();
  const [membership] = await db.insert(schema.memberships).values({ organizationId: organization.id, userId: user.id, status: 'active' }).returning();
  const [role] = await db.insert(schema.roles).values({ organizationId: organization.id, name: 'Owner', permissions: [...ALL_PERMISSIONS] }).returning();
  await db.insert(schema.membershipRoles).values({ membershipId: membership.id, roleId: role.id });
  await request('POST', '/auth/login', { email: 'mfa@api.test', password: 'Password!123' });
});

afterAll(async () => {
  await app?.close();
});

describe('MFA API', () => {
  it('reports status and rejects invalid codes', async () => {
    expect((await request('GET', '/auth/mfa/status')).payload).toEqual({ enabled: false });
    await request('POST', '/auth/mfa/enroll');
    const res = await request('POST', '/auth/mfa/verify', { code: '000000' });
    expect(res.status).toBe(400);
  });

  it('requires a six-digit code', async () => {
    const res = await request('POST', '/auth/mfa/verify', { code: '123' });
    expect(res.status).toBe(400);
  });
});