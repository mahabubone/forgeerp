import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { branches, memberships, membershipRoles, organizations, roles, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { AuditService } from '../../src/modules/access/audit.service';
import { AccountsService } from '../../src/modules/finance/accounts.service';
import { actorFor, resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';

let app: INestApplication;
let base: string;
let organizationId: string;
let adminUserId: string;
const admin = new CookieJar();
const viewer = new CookieJar();
const reviewer = new CookieJar();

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

async function seedUser(email: string, permissions: string[]) {
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: await hashPassword('stat-pass'), fullName: email })
    .returning();
  const [membership] = await db
    .insert(memberships)
    .values({ organizationId, userId: user.id, status: 'active' })
    .returning();
  const [role] = await db
    .insert(roles)
    .values({ organizationId, name: `role-${email}`, permissions })
    .returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });
  return user;
}

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;

  const [organization] = await db
    .insert(organizations)
    .values({ name: 'Stat API Org', businessIdentifier: 'STAT-API-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  organizationId = organization.id;
  await db.insert(branches).values({ organizationId, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });
  adminUserId = (await seedUser('admin@stat.test', [...ALL_PERMISSIONS])).id;
  await seedUser('viewer@stat.test', ['stat.view']);
  await seedUser('reviewer@stat.test', ['stat.view', 'stat.review']);

  const actor = actorFor(adminUserId, organizationId, [...ALL_PERMISSIONS]);
  const accountsService = new AccountsService(db, new AuditService(db));
  await accountsService.createPeriod(organizationId, { code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30' }, actor);
  for (const [code, type] of [['CASH', 'Asset'], ['REV', 'Revenue'], ['TAX', 'Liability'], ['TDS', 'Liability']] as const) {
    await accountsService.create(organizationId, { code, name: code, accountType: type }, actor);
  }

  await request(admin, 'POST', '/auth/login', { email: 'admin@stat.test', password: 'stat-pass' });
  await request(viewer, 'POST', '/auth/login', { email: 'viewer@stat.test', password: 'stat-pass' });
  await request(reviewer, 'POST', '/auth/login', { email: 'reviewer@stat.test', password: 'stat-pass' });
});

afterAll(async () => {
  await app?.close();
});

describe('statutory drafts API', () => {
  it('rejects generation without stat.manage', async () => {
    const res = await request(viewer, 'POST', '/statutory-filings/generate', { type: 'vat', period: '2026-11' });
    expect(res.status).toBe(403);
  });

  it('generates and lists a draft with no compliance claim', async () => {
    const generated = await request(admin, 'POST', '/statutory-filings/generate', { type: 'vat', period: '2026-11' });
    expect(generated.status).toBe(201);
    expect(generated.payload.status).toBe('DRAFT');
    expect(generated.payload.summary.note).toContain('no statutory compliance claim');

    const list = await request(admin, 'GET', '/statutory-filings');
    expect(list.status).toBe(200);
    expect(list.payload).toHaveLength(1);
  });
});
describe('statutory review API', () => {
  it('rejects review without stat.review', async () => {
    const res = await request(viewer, 'POST', '/statutory-filings/00000000-0000-0000-0000-000000000000/review', { decision: 'REVIEWED' });
    expect(res.status).toBe(403);
  });

  it('requires a different reviewer, then exposes evidence and a labelled export', async () => {
    const generated = await request(admin, 'POST', '/statutory-filings/generate', { type: 'tds', period: '2026-11' });
    expect(generated.status).toBe(201);
    const id = generated.payload.id as string;

    const selfReview = await request(admin, 'POST', `/statutory-filings/${id}/review`, { decision: 'REVIEWED' });
    expect(selfReview.status).toBe(400);

    const reviewed = await request(reviewer, 'POST', `/statutory-filings/${id}/review`, { decision: 'REVIEWED', note: 'Checked' });
    expect(reviewed.status).toBe(200);
    expect(reviewed.payload.status).toBe('REVIEWED');
    expect(reviewed.payload.summary.reviewer).toBeTruthy();

    const evidence = await request(reviewer, 'GET', `/statutory-filings/${id}/evidence`);
    expect(evidence.status).toBe(200);
    expect(evidence.payload.reconciles).toBe(true);

    const csv = await fetch(`${base}/statutory-filings/${id}/export`, { headers: reviewer.header() });
    expect(csv.status).toBe(200);
    expect(await csv.text()).toContain('NOT A STATUTORY RETURN');

    const regenerated = await request(admin, 'POST', '/statutory-filings/generate', { type: 'tds', period: '2026-11' });
    expect(regenerated.status).toBe(400);
  });
});
