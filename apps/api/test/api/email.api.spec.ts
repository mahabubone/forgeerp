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

let organizationId: string;

async function seedUser(email: string, permissions: string[]) {
  const schema = await import('../../src/db/schema');
  const [user] = await db.insert(users).values({ email, passwordHash: await hashPassword('email-pass'), fullName: email }).returning();
  const [membership] = await db.insert(schema.memberships).values({ organizationId, userId: user.id, status: 'active' }).returning();
  const [role] = await db.insert(schema.roles).values({ organizationId, name: `role-${email}`, permissions }).returning();
  await db.insert(schema.membershipRoles).values({ membershipId: membership.id, roleId: role.id });
}

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;
  const schema = await import('../../src/db/schema');
  const [organization] = await db.insert(schema.organizations).values({
    name: 'Email API Org', businessIdentifier: 'EMAIL-API-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka',
  }).returning();
  organizationId = organization.id;
  await db.insert(schema.branches).values({ organizationId, code: 'MAIN', name: 'Main', isDefault: true });
  await seedUser('admin@email.test', [...ALL_PERMISSIONS]);
  await seedUser('viewer@email.test', ['org.view', 'notif.view']);
  await request(admin, 'POST', '/auth/login', { email: 'admin@email.test', password: 'email-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@email.test', password: 'email-pass' });
});

afterAll(async () => {
  await app?.close();
});

describe('email API', () => {
  it('rejects settings save without org.manage', async () => {
    const res = await request(viewer, 'POST', '/email/settings', {
      host: 'localhost', port: 1025, fromAddress: 'no-reply@forgerp.local', secure: false,
    });
    expect(res.status).toBe(403);
  });

  it('saves settings and lists deliveries', async () => {
    const saved = await request(admin, 'POST', '/email/settings', {
      host: 'localhost', port: 1025, fromAddress: 'no-reply@forgerp.local', secure: false,
    });
    expect(saved.status).toBe(201);
    expect(saved.payload.fromAddress).toBe('no-reply@forgerp.local');
    const list = await request(admin, 'GET', '/email/deliveries');
    expect(list.status).toBe(200);
    expect(Array.isArray(list.payload)).toBe(true);
  });

  it('reports a redacted provider', async () => {
    const res = await request(admin, 'GET', '/email/provider');
    expect(res.status).toBe(200);
    expect(res.payload.provider).toBe('local');
    expect(JSON.stringify(res.payload)).not.toContain('password');
  });

  it('verifies the connection without exposing credentials', async () => {
    const res = await request(admin, 'POST', '/email/verify-connection');
    expect(res.status).toBe(200);
    expect(res.payload.provider.host).toBe('localhost');
    expect(JSON.stringify(res.payload)).not.toContain('secret');
  });

  it('rejects an invalid test recipient', async () => {
    const res = await request(admin, 'POST', '/email/test', { to: 'not-an-email' });
    expect(res.status).toBe(400);
  });
});