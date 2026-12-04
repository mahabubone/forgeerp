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
  const [organization] = await db.insert(schema.organizations).values({ name: 'Session API Org', businessIdentifier: 'SESSION-API', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' }).returning();
  const [user] = await db.insert(users).values({ email: 'session@api.test', passwordHash: await hashPassword('Password!123'), fullName: 'Session' }).returning();
  const [membership] = await db.insert(schema.memberships).values({ organizationId: organization.id, userId: user.id, status: 'active' }).returning();
  const [role] = await db.insert(schema.roles).values({ organizationId: organization.id, name: 'Owner', permissions: [...ALL_PERMISSIONS] }).returning();
  await db.insert(schema.membershipRoles).values({ membershipId: membership.id, roleId: role.id });
  await request('POST', '/auth/login', { email: 'session@api.test', password: 'Password!123' });
});

afterAll(async () => {
  await app?.close();
});

describe('session API', () => {
  it('lists sessions without exposing token hashes', async () => {
    const res = await request('GET', '/auth/sessions');
    expect(res.status).toBe(200);
    expect(res.payload.length).toBeGreaterThan(0);
    expect(res.payload[0]).not.toHaveProperty('tokenHash');
  });

  it('revokes all sessions and blocks subsequent requests', async () => {
    const res = await request('POST', '/auth/sessions/revoke-all');
    expect(res.status).toBe(200);
    expect((await request('GET', '/auth/me')).status).toBe(401);
  });
});