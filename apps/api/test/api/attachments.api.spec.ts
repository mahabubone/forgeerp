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

async function request(method: string, path: string, body?: FormData | unknown) {
  const headers: Record<string, string> = { ...jar.header() };
  if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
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
  const [organization] = await db.insert(schema.organizations).values({ name: 'Files API Org', businessIdentifier: 'FILES-API', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' }).returning();
  const [user] = await db.insert(users).values({ email: 'files@api.test', passwordHash: await hashPassword('Password!123'), fullName: 'Files' }).returning();
  const [membership] = await db.insert(schema.memberships).values({ organizationId: organization.id, userId: user.id, status: 'active' }).returning();
  const [role] = await db.insert(schema.roles).values({ organizationId: organization.id, name: 'Owner', permissions: [...ALL_PERMISSIONS] }).returning();
  await db.insert(schema.membershipRoles).values({ membershipId: membership.id, roleId: role.id });
  await request('POST', '/auth/login', { email: 'files@api.test', password: 'Password!123' });
});

afterAll(async () => {
  await app?.close();
});

describe('attachments API', () => {
  it('uploads, lists, downloads, and deletes a text attachment', async () => {
    const form = new FormData();
    form.append('file', new Blob(['hello'], { type: 'text/plain' }), 'note.txt');
    const uploaded = await request('POST', '/attachments', form);
    expect(uploaded.status).toBe(201);
    expect(uploaded.payload.fileName).toBe('note.txt');

    const list = await request('GET', '/attachments');
    expect(list.payload).toHaveLength(1);

    const download = await fetch(`${base}/attachments/${uploaded.payload.id}`, { headers: jar.header() });
    expect(download.status).toBe(200);
    expect(await download.text()).toBe('hello');

    expect((await request('POST', `/attachments/${uploaded.payload.id}/delete`)).status).toBe(201);
    expect((await request('GET', '/attachments')).payload).toHaveLength(0);
  });

  it('rejects an unsupported file type', async () => {
    const form = new FormData();
    form.append('file', new Blob(['x'], { type: 'application/x-msdownload' }), 'bad.exe');
    const res = await request('POST', '/attachments', form);
    expect(res.status).toBe(400);
  });
});