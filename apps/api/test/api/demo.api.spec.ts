import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { demoSessions, demoWorkspaces, organizations, products } from '../../src/db/schema';
import { eq } from 'drizzle-orm';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';

let app: INestApplication;
let base: string;

async function request(method: string, path: string, body?: unknown, jar = new CookieJar()) {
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

const previousPerIpCap = process.env.DEMO_MAX_ACTIVE_PER_IP;
const previousMaxActive = process.env.DEMO_MAX_ACTIVE_SESSIONS;

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;
  process.env.DEMO_MAX_ACTIVE_PER_IP = '10';
});

afterAll(async () => {
  if (previousPerIpCap === undefined) delete process.env.DEMO_MAX_ACTIVE_PER_IP;
  else process.env.DEMO_MAX_ACTIVE_PER_IP = previousPerIpCap;
  if (previousMaxActive === undefined) delete process.env.DEMO_MAX_ACTIVE_SESSIONS;
  else process.env.DEMO_MAX_ACTIVE_SESSIONS = previousMaxActive;
  await app?.close();
});

describe('isolated demo sessions (API)', () => {
  it('exposes demo status and presets without authentication', async () => {
    const res = await request('GET', '/demo/status');
    expect(res.status).toBe(200);
    expect(res.payload.notice).toContain('fictional data');
    expect(res.payload.presets.map((p: { id: string }) => p.id)).toEqual([
      'executive',
      'warehouse',
      'production',
      'sales',
      'admin',
    ]);
  });

  it('provisions an isolated seeded workspace and least-privilege session', async () => {
    const jar = new CookieJar();
    const start = await request('POST', '/demo/start', { role: 'admin' }, jar);
    expect(start.status).toBe(201);
    expect(start.payload.organizationName).toMatch(/^Northstar Demo /);
    expect(start.payload.notice).toContain('fictional data');
    expect(jar.header()).toBeDefined();

    const me = await request('GET', '/auth/me', undefined, jar);
    expect(me.status).toBe(200);
    expect(me.payload.organizations).toHaveLength(1);
    expect(me.payload.organizations[0].name).toBe(start.payload.organizationName);
    expect(me.payload.permissions).not.toContain('org.manage');
    expect(me.payload.permissions).not.toContain('user.manage');

    const overview = await request('GET', '/dashboard/overview', undefined, jar);
    expect(overview.status).toBe(200);
    expect(overview.payload.kpis.length).toBeGreaterThan(0);

    const seededProducts = await db
      .select()
      .from(products)
      .where(eq(products.organizationId, me.payload.activeOrganizationId));
    expect(seededProducts.length).toBeGreaterThanOrEqual(3);
  });

  it('isolates concurrent demo visitors from each other', async () => {
    const jarA = new CookieJar();
    const jarB = new CookieJar();
    const a = await request('POST', '/demo/start', { role: 'admin' }, jarA);
    const b = await request('POST', '/demo/start', { role: 'executive' }, jarB);
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(a.payload.workspaceId).not.toBe(b.payload.workspaceId);

    const meA = await request('GET', '/auth/me', undefined, jarA);
    const meB = await request('GET', '/auth/me', undefined, jarB);
    expect(meA.payload.activeOrganizationId).not.toBe(meB.payload.activeOrganizationId);

    // A cannot supply B's organizationId to gain access.
    const spoof = await request(
      'GET',
      `/stock?organizationId=${meB.payload.activeOrganizationId}`,
      undefined,
      jarA,
    );
    expect(spoof.status).toBe(200);
    expect(spoof.payload.every((row: { organizationId: string }) => row.organizationId === meA.payload.activeOrganizationId)).toBe(true);
  });

  it('switches role presets with server-enforced permissions and ends sessions', async () => {
    const jar = new CookieJar();
    await request('POST', '/demo/start', { role: 'admin' }, jar);
    expect((await request('POST', '/demo/role', { role: 'executive' }, jar)).payload.role).toBe('executive');
    expect((await request('POST', '/units', { code: 'BOX', name: 'Box' }, jar)).status).toBe(403);
    expect((await request('POST', '/demo/role', { role: 'admin' }, jar)).payload.role).toBe('admin');
    expect((await request('POST', '/units', { code: 'BOX', name: 'Box' }, jar)).status).toBeLessThan(300);
    expect((await request('POST', '/demo/role', { role: 'unknown' }, jar)).status).toBe(403);
    expect((await request('POST', '/demo/end', undefined, jar)).status).toBe(200);
    expect((await request('GET', '/auth/me', undefined, jar)).status).toBe(401);
  });

  it('tears down the demo organization immediately when a session ends', async () => {
    const jar = new CookieJar();
    const started = await request('POST', '/demo/start', {}, jar);
    expect(started.status).toBe(201);
    const [workspace] = await db
      .select()
      .from(demoWorkspaces)
      .where(eq(demoWorkspaces.id, started.payload.workspaceId));
    expect((await request('POST', '/demo/end', undefined, jar)).status).toBe(200);
    expect(await db.select().from(organizations).where(eq(organizations.id, workspace.organizationId))).toHaveLength(0);
    expect(await db.select().from(demoWorkspaces).where(eq(demoWorkspaces.id, workspace.id))).toHaveLength(0);
    expect(await db.select().from(demoSessions).where(eq(demoSessions.workspaceId, workspace.id))).toHaveLength(0);
    expect((await request('GET', '/auth/me', undefined, jar)).status).toBe(401);
  });

  it('caps active demo workspaces per IP independently of the global cap', async () => {
    const previous = process.env.DEMO_MAX_ACTIVE_PER_IP;
    process.env.DEMO_MAX_ACTIVE_PER_IP = '2';
    try {
      await db
        .update(demoWorkspaces)
        .set({ expiresAt: new Date(Date.now() - 60_000) })
        .where(eq(demoWorkspaces.status, 'ACTIVE'));
      const jarA = new CookieJar();
      const jarB = new CookieJar();
      const jarC = new CookieJar();
      expect((await request('POST', '/demo/start', {}, jarA)).status).toBe(201);
      expect((await request('POST', '/demo/start', {}, jarB)).status).toBe(201);
      expect((await request('POST', '/demo/start', {}, jarC)).status).toBe(503);
    } finally {
      process.env.DEMO_MAX_ACTIVE_PER_IP = previous ?? '10';
    }
  });

  it('enforces the active session cap', async () => {
    const previous = process.env.DEMO_MAX_ACTIVE_SESSIONS;
    process.env.DEMO_MAX_ACTIVE_SESSIONS = '2';
    try {
      // Expire workspaces from earlier tests so the cap boundary is deterministic.
      await db
        .update(demoWorkspaces)
        .set({ expiresAt: new Date(Date.now() - 60_000) })
        .where(eq(demoWorkspaces.status, 'ACTIVE'));
      const jarA = new CookieJar();
      const jarB = new CookieJar();
      const jarC = new CookieJar();
      expect((await request('POST', '/demo/start', {}, jarA)).status).toBe(201);
      expect((await request('POST', '/demo/start', {}, jarB)).status).toBe(201);
      expect((await request('POST', '/demo/start', {}, jarC)).status).toBe(503);
    } finally {
      if (previous === undefined) delete process.env.DEMO_MAX_ACTIVE_SESSIONS;
      else process.env.DEMO_MAX_ACTIVE_SESSIONS = previous;
    }
  });

  it('cleans up only expired demo workspaces and preserves non-demo data', async () => {
    const { DemoProvisioningService } = await import('../../src/modules/demo/demo.service');
    const service = new DemoProvisioningService(db);
    const jar = new CookieJar();
    const started = await request('POST', '/demo/start', {}, jar);
    expect(started.status).toBe(201);

    // Create a non-demo organization that must never be touched by cleanup.
    const [realOrg] = await db
      .insert(organizations)
      .values({ name: 'Permanent Org', businessIdentifier: 'PERMANENT-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
      .returning();

    const [workspace] = await db
      .select()
      .from(demoWorkspaces)
      .where(eq(demoWorkspaces.id, started.payload.workspaceId));
    await db
      .update(demoWorkspaces)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(demoWorkspaces.id, workspace.id));

    const first = await service.cleanupExpired(new Date());
    expect(first.workspaces).toBe(1);
    const second = await service.cleanupExpired(new Date());
    expect(second.workspaces).toBe(0);

    expect(await db.select().from(organizations).where(eq(organizations.id, workspace.organizationId))).toHaveLength(0);
    expect(await db.select().from(organizations).where(eq(organizations.id, realOrg.id))).toHaveLength(1);
    const remainingSessions = await db
      .select()
      .from(demoSessions)
      .where(eq(demoSessions.workspaceId, workspace.id));
    expect(remainingSessions).toHaveLength(0);
    expect((await request('GET', '/auth/me', undefined, jar)).status).toBe(401);
  });
});
