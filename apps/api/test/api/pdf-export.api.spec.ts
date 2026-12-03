import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { customers, salesInvoices, users } from '../../src/db/schema';
import { hashPassword } from '../../src/common/crypto';
import { ALL_PERMISSIONS } from '../../src/modules/access/starter-roles';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';

let app: INestApplication;
let base: string;
let invoiceId: string;
const jar = new CookieJar();

async function request(method: string, path: string, body?: unknown) {
  const headers: Record<string, string> = { ...jar.header() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  jar.capture(response);
  return { status: response.status, headers: response.headers, buffer: Buffer.from(await response.arrayBuffer()) };
}

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;
  const schema = await import('../../src/db/schema');
  const [organization] = await db.insert(schema.organizations).values({ name: 'PDF API Org', businessIdentifier: 'PDF-API', baseCurrency: 'BDT', timezone: 'Asia/Dhaka' }).returning();
  const [user] = await db.insert(users).values({ email: 'pdf@api.test', passwordHash: await hashPassword('Password!123'), fullName: 'PDF' }).returning();
  const [membership] = await db.insert(schema.memberships).values({ organizationId: organization.id, userId: user.id, status: 'active' }).returning();
  const [role] = await db.insert(schema.roles).values({ organizationId: organization.id, name: 'Owner', permissions: [...ALL_PERMISSIONS] }).returning();
  await db.insert(schema.membershipRoles).values({ membershipId: membership.id, roleId: role.id });
  const [customer] = await db.insert(customers).values({ organizationId: organization.id, code: 'CUST', name: 'Customer' }).returning();
  const [invoice] = await db.insert(salesInvoices).values({
    organizationId: organization.id, number: 'INV-2026-000001', customerId: customer.id,
    invoiceDate: new Date('2026-12-01'), total: '150.000000', currency: 'BDT',
  }).returning();
  invoiceId = invoice.id;
  await request('POST', '/auth/login', { email: 'pdf@api.test', password: 'Password!123' });
});

afterAll(async () => {
  await app?.close();
});

describe('PDF API', () => {
  it('downloads an invoice PDF', async () => {
    const res = await request('GET', `/documents/sales_invoice/${invoiceId}/pdf`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/pdf');
    expect(res.buffer.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('returns 404 for an unknown invoice', async () => {
    const res = await request('GET', '/documents/sales_invoice/00000000-0000-4000-8000-000000000000/pdf');
    expect(res.status).toBe(404);
  });
});