import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { emailVerificationTokens, passwordResetTokens, users } from '../../src/db/schema';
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
  const [organization] = await db.insert(schema.organizations).values({ name: 'Verify API Org', businessIdentifier: 'VERIFY-API', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' }).returning();
  const [user] = await db.insert(users).values({ email: 'verify@api.test', passwordHash: await hashPassword('Password!123'), fullName: 'Verify', emailVerifiedAt: new Date() }).returning();
  const [membership] = await db.insert(schema.memberships).values({ organizationId: organization.id, userId: user.id, status: 'active' }).returning();
  const [role] = await db.insert(schema.roles).values({ organizationId: organization.id, name: 'Owner', permissions: [...ALL_PERMISSIONS] }).returning();
  await db.insert(schema.membershipRoles).values({ membershipId: membership.id, roleId: role.id });
  await request('POST', '/auth/login', { email: 'verify@api.test', password: 'Password!123' });
});

afterAll(async () => {
  await app?.close();
});

describe('email verification API', () => {
  it('exposes email verification status in /auth/me', async () => {
    const res = await request('GET', '/auth/me');
    expect(res.status).toBe(200);
    expect(res.payload.user.emailVerified).toBe(true);
  });

  it('rejects an invalid verification token', async () => {
    const res = await request('POST', '/auth/email/verify', { token: 'bad' });
    expect(res.status).toBe(400);
  });

  it('accepts a resend request for the authenticated user', async () => {
    const res = await request('POST', '/auth/email/resend', { email: 'verify@api.test' });
    expect(res.status).toBe(202);
    expect(await db.select().from(emailVerificationTokens)).toHaveLength(1);
  });

  it('does not issue a password reset token for unverified addresses', async () => {
    const [user] = await db.select().from(users).where(eq(users.email, 'verify@api.test'));
    await db.update(users).set({ emailVerifiedAt: null }).where(eq(users.email, 'verify@api.test'));
    const res = await request('POST', '/auth/password/forgot', { email: user.email });
    expect(res.status).toBe(202);
    const tokens = await db.select().from(passwordResetTokens);
    expect(tokens).toHaveLength(0);
  });
});