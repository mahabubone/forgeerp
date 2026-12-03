import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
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
  return { status: response.status, headers: response.headers, payload: await response.json() };
}

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;
});

afterAll(async () => {
  await app?.close();
});

describe('observability API', () => {
  it('returns a request ID header on every response', async () => {
    const res = await fetch(`${base}/health/live`);
    expect(res.headers.get('x-request-id')).toBeTruthy();
  });

  it('honours a supplied request ID', async () => {
    const res = await fetch(`${base}/health/live`, { headers: { 'X-Request-Id': 'test-id' } });
    expect(res.headers.get('x-request-id')).toBe('test-id');
  });

  it('reports liveness and readiness', async () => {
    expect((await request('GET', '/health/live')).payload.status).toBe('ok');
    const ready = await request('GET', '/health/ready');
    expect(ready.payload.status).toBe('ready');
    expect(ready.payload.database).toBe('ok');
    expect(ready.payload.queue).toBe('ok');
  });
});