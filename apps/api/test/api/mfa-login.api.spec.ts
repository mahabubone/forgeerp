import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { totp } from '../../src/modules/auth/mfa-math';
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

let secret = '';

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;
  const schema = await import('../../src/db/schema');
  const [organization] = await db
    .insert(schema.organizations)
    .values({ name: 'MFA Login Org', businessIdentifier: 'MFA-LOGIN', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  const [user] = await db
    .insert(users)
    .values({ email: 'mfa-login@api.test', passwordHash: await hashPassword('Password!123'), fullName: 'MFA Login' })
    .returning();
  const [membership] = await db
    .insert(schema.memberships)
    .values({ organizationId: organization.id, userId: user.id, status: 'active' })
    .returning();
  const [role] = await db
    .insert(schema.roles)
    .values({ organizationId: organization.id, name: 'Owner', permissions: [...ALL_PERMISSIONS] })
    .returning();
  await db.insert(schema.membershipRoles).values({ membershipId: membership.id, roleId: role.id });

  expect((await request('POST', '/auth/login', { email: 'mfa-login@api.test', password: 'Password!123' })).status).toBe(200);
  const enrolled = await request('POST', '/auth/mfa/enroll');
  secret = enrolled.payload.secret;
  expect((await request('POST', '/auth/mfa/verify', { code: totp(secret) })).status).toBe(200);
  expect((await request('POST', '/auth/logout')).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('MFA enforcement at login', () => {
  it('requires a second factor for enrolled users', async () => {
    const missing = await request('POST', '/auth/login', {
      email: 'mfa-login@api.test',
      password: 'Password!123',
    });
    expect(missing.status).toBe(403);
    expect(missing.payload.code).toBe('MFA_REQUIRED');
    expect(missing.payload.message).toContain('MFA');
    expect((await request('GET', '/auth/me')).status).toBe(401);
  });

  it('rejects an invalid second factor without creating a session', async () => {
    const invalid = await request('POST', '/auth/login', {
      email: 'mfa-login@api.test',
      password: 'Password!123',
      mfaCode: '000000',
    });
    expect(invalid.status).toBe(401);
    expect((await request('GET', '/auth/me')).status).toBe(401);
  });

  it('issues a session for a valid TOTP code', async () => {
    const ok = await request('POST', '/auth/login', {
      email: 'mfa-login@api.test',
      password: 'Password!123',
      mfaCode: totp(secret),
    });
    expect(ok.status).toBe(200);
    expect((await request('GET', '/auth/me')).status).toBe(200);
  });
});
