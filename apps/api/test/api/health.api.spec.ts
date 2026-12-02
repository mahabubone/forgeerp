import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';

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

describe('health API', () => {
  it('reports readiness without authentication', async () => {
    const response = await fetch(`${base}/health`);
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.status).toBe('ok');
    expect(payload.database).toBe('ok');
    expect(payload.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });

  it('is not affected by session cookies', async () => {
    const jar = new CookieJar();
    void jar;
    const response = await fetch(`${base}/health`, { headers: { Cookie: 'forgerp_session=invalid' } });
    expect(response.status).toBe(200);
  });
});