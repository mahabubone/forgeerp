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
  const schema = await import('../../src/db/schema');
  const [organization] = await db.insert(schema.organizations).values({
    name: 'Password API Org', businessIdentifier: 'PASSWORD-API', baseCurrency: 'BDT', timezone: 'Asia/Dhaka',
  }).returning();
  const [user] = await db.insert(users).values({
    email: 'pw@api.test', passwordHash: await hashPassword('OldPassword!123'), fullName: 'PW',
  }).returning();
  const [membership] = await db.insert(schema.memberships).values({ organizationId: organization.id, userId: user.id, status: 'active' }).returning();
  const [role] = await db.insert(schema.roles).values({ organizationId: organization.id, name: 'Owner', permissions: [...ALL_PERMISSIONS] }).returning();
  await db.insert(schema.membershipRoles).values({ membershipId: membership.id, roleId: role.id });
  await request('POST', '/auth/login', { email: 'pw@api.test', password: 'OldPassword!123' });
});

afterAll(async () => {
  await app?.close();
});

describe('password API', () => {
  it('rejects a weak new password', async () => {
    const res = await request('POST', '/auth/password/change', { currentPassword: 'OldPassword!123', newPassword: 'weak' });
    expect(res.status).toBe(400);
  });

  it('changes the password and rejects the old one', async () => {
    const changed = await request('POST', '/auth/password/change', {
      currentPassword: 'OldPassword!123',
      newPassword: 'NewPassword!456',
    });
    expect(changed.status).toBe(200);
    await request('POST', '/auth/logout');
    const oldLogin = await request('POST', '/auth/login', { email: 'pw@api.test', password: 'OldPassword!123' });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request('POST', '/auth/login', { email: 'pw@api.test', password: 'NewPassword!456' });
    expect(newLogin.status).toBe(200);
  });

  it('returns a generic response for forgot-password', async () => {
    const res = await request('POST', '/auth/password/forgot', { email: 'unknown@api.test' });
    expect(res.status).toBe(202);
    expect(res.payload).toEqual({ ok: true });
  });
});