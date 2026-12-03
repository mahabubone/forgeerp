import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { resetDatabase } from '../helpers';
import { createTestApp } from './helpers';

let app: INestApplication;
let base: string;

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;
});

afterAll(async () => {
  await app?.close();
});

describe('CSRF API', () => {
  it('issues a readable CSRF cookie and token', async () => {
    const res = await fetch(`${base}/auth/csrf`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.token).toMatch(/^[A-Za-z0-9_-]{16,128}$/);
    expect(res.headers.get('set-cookie')).toContain('forgerp_csrf');
    expect(res.headers.get('set-cookie')).not.toContain('HttpOnly');
  });

  it('rejects a state-changing request with a cookie but no token', async () => {
    const csrf = await fetch(`${base}/auth/csrf`);
    const cookie = csrf.headers.get('set-cookie')!.split(';')[0];
    const res = await fetch(`${base}/auth/password/forgot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ email: 'nobody@test.local' }),
    });
    expect(res.status).toBe(403);
  });

  it('accepts a matching double-submit token', async () => {
    const csrf = await fetch(`${base}/auth/csrf`);
    const cookie = csrf.headers.get('set-cookie')!.split(';')[0];
    const token = (await csrf.json()).token as string;
    const res = await fetch(`${base}/auth/password/forgot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': token },
      body: JSON.stringify({ email: 'nobody@test.local' }),
    });
    expect(res.status).toBe(202);
  });
});