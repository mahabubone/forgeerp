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
import { CookieJar, createTestApp } from '../api/helpers';

let app: INestApplication;
let base: string;
const jar = new CookieJar();
const reviewerJar = new CookieJar();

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

async function requestAs(jar: CookieJar, method: string, path: string, body?: unknown) {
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

  const [organization] = await db
    .insert(organizations)
    .values({ name: 'Stat E2E Org', businessIdentifier: 'STAT-E2E-ORG', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' })
    .returning();
  await db.insert(branches).values({ organizationId: organization.id, code: 'MAIN', name: 'Main', isDefault: true, status: 'active' });

  const [user] = await db
    .insert(users)
    .values({ email: 'admin@stat-e2e.test', passwordHash: await hashPassword('e2e-pass'), fullName: 'Stat Admin' })
    .returning();
  const [membership] = await db
    .insert(memberships)
    .values({ organizationId: organization.id, userId: user.id, status: 'active' })
    .returning();
  const [role] = await db
    .insert(roles)
    .values({ organizationId: organization.id, name: 'Owner', permissions: [...ALL_PERMISSIONS] })
    .returning();
  await db.insert(membershipRoles).values({ membershipId: membership.id, roleId: role.id });

  const actor = actorFor(user.id, organization.id, [...ALL_PERMISSIONS]);
  const accountsService = new AccountsService(db, new AuditService(db));
  await accountsService.createPeriod(organization.id, { code: '2026-11', startDate: '2026-11-01', endDate: '2026-11-30' }, actor);
  for (const [code, type] of [['CASH', 'Asset'], ['REV', 'Revenue'], ['TAX', 'Liability']] as const) {
    await accountsService.create(organization.id, { code, name: code, accountType: type }, actor);
  }

  const [reviewer] = await db
    .insert(users)
    .values({ email: 'reviewer@stat-e2e.test', passwordHash: await hashPassword('e2e-pass'), fullName: 'Tax Reviewer' })
    .returning();
  const [reviewerMembership] = await db
    .insert(memberships)
    .values({ organizationId: organization.id, userId: reviewer.id, status: 'active' })
    .returning();
  const [reviewerRole] = await db
    .insert(roles)
    .values({ organizationId: organization.id, name: 'Tax Reviewer', permissions: ['stat.view', 'stat.review'] })
    .returning();
  await db.insert(membershipRoles).values({ membershipId: reviewerMembership.id, roleId: reviewerRole.id });

  expect((await request('POST', '/auth/login', { email: 'admin@stat-e2e.test', password: 'e2e-pass' })).status).toBe(200);
  expect((await requestAs(reviewerJar, 'POST', '/auth/login', { email: 'reviewer@stat-e2e.test', password: 'e2e-pass' })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('R5 statutory draft end-to-end workflow', () => {
  it('generates a VAT draft summary without a compliance claim', async () => {
    const generated = await request('POST', '/statutory-filings/generate', { type: 'vat', period: '2026-11' });
    expect(generated.status).toBe(201);
    expect(generated.payload.status).toBe('DRAFT');
    expect(generated.payload.summary.reviewer).toBe('Pending legal/tax review');
    expect(generated.payload.summary.note).toContain('no statutory compliance claim');

    const list = await request('GET', '/statutory-filings');
    expect(list.payload).toHaveLength(1);
  });
});
describe('STAT-002 statutory review end-to-end workflow', () => {
  it('reviews a draft as a different user and verifies reconciled evidence', async () => {
    const generated = await request('POST', '/statutory-filings/generate', { type: 'vat', period: '2026-11' });
    expect(generated.status).toBe(201);
    const id = generated.payload.id as string;

    const reviewed = await requestAs(reviewerJar, 'POST', `/statutory-filings/${id}/review`, {
      decision: 'REVIEWED',
      note: 'Reviewed working paper',
    });
    expect(reviewed.status).toBe(200);
    expect(reviewed.payload.status).toBe('REVIEWED');
    expect(reviewed.payload.summary.note).toContain('no statutory compliance claim');

    const evidence = await requestAs(reviewerJar, 'GET', `/statutory-filings/${id}/evidence`);
    expect(evidence.status).toBe(200);
    expect(evidence.payload.reconciles).toBe(true);
  });
});
