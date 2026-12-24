import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { db } from '../../src/db/client';
import { customerReceipts, journals, paymentRequests, users } from '../../src/db/schema';
import { eq } from 'drizzle-orm';
import { signCallback } from '../../src/modules/integrations/signature';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';
import { seedIntegrationFixture, type IntegrationFixture } from '../helpers/integrations-fixture';

let app: INestApplication;
let base: string;
let fixture: IntegrationFixture;
const jar = new CookieJar();

const secret = process.env.WEBHOOK_SIGNING_SECRET ?? 'local-demo-webhook-signing-secret';

async function request(method: string, path: string, body?: unknown, cookie = jar) {
  const headers: Record<string, string> = { ...cookie.header() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  cookie.capture(response);
  const text = await response.text();
  return { status: response.status, payload: text ? JSON.parse(text) : undefined };
}

function signed(fields: {
  eventId: string;
  providerReference: string;
  eventType: 'payment.succeeded' | 'payment.failed';
  amount: string;
  currency: string;
}) {
  return { ...fields, signature: signCallback(fields, secret) };
}

beforeAll(async () => {
  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;
  fixture = await seedIntegrationFixture();
  const [user] = await db.select().from(users).where(eq(users.id, fixture.userId));
  expect((await request('POST', '/auth/login', { email: user.email, password: 'Password!123' })).status).toBe(200);
});

afterAll(async () => {
  await app?.close();
});

describe('integration simulator API', () => {
  it('reports mock-only provider status', async () => {
    const res = await request('GET', '/integrations/providers');
    expect(res.status).toBe(200);
    expect(res.payload.provider).toBe('mock_payment');
    expect(res.payload.simulated).toBe(true);
    expect(res.payload.notice).toContain('NO REAL MONEY MOVES');
  });

  it('rejects invalid invoice, amount, currency and organization', async () => {
    expect(
      (await request('POST', '/integrations/payment-requests', {
        invoiceId: fixture.otherInvoiceId,
        amount: '100',
        currency: 'BDT',
        idempotencyKey: 'idem-cross-org-001',
      })).status,
    ).toBe(400);
    expect(
      (await request('POST', '/integrations/payment-requests', {
        invoiceId: fixture.invoiceId,
        amount: '2500',
        currency: 'BDT',
        idempotencyKey: 'idem-over-amount',
      })).status,
    ).toBe(400);
    expect(
      (await request('POST', '/integrations/payment-requests', {
        invoiceId: fixture.invoiceId,
        amount: '100',
        currency: 'USD',
        idempotencyKey: 'idem-wrong-currency',
      })).status,
    ).toBe(400);
  });

  it('settles a success scenario exactly once and records duplicate callbacks', async () => {
    const created = await request('POST', '/integrations/payment-requests', {
      invoiceId: fixture.invoiceId,
      amount: '450',
      currency: 'BDT',
      scenario: 'success',
      idempotencyKey: 'idem-success-001',
    });
    expect(created.status).toBe(201);
    expect(created.payload.status).toBe('SUCCEEDED');
    expect(created.payload.providerReference).toMatch(/^mockpay_/);
    expect(created.payload.receiptId).toBeTruthy();

    const receipts = await db.select().from(customerReceipts).where(eq(customerReceipts.organizationId, fixture.organizationId));
    const journalsAll = await db.select().from(journals).where(eq(journals.organizationId, fixture.organizationId));
    expect(receipts).toHaveLength(1);
    expect(journalsAll).toHaveLength(1);
    expect(journalsAll[0].status).toBe('POSTED');

    // Same idempotency key returns the same request without a new settlement.
    const repeat = await request('POST', '/integrations/payment-requests', {
      invoiceId: fixture.invoiceId,
      amount: '450',
      currency: 'BDT',
      scenario: 'success',
      idempotencyKey: 'idem-success-001',
    });
    expect(repeat.status).toBe(201);
    expect(repeat.payload.id).toBe(created.payload.id);

    // Replay of the exact callback event and a fresh event for the same request do not re-settle.
    const events = await request('GET', '/integrations/events');
    const accepted = events.payload.find(
      (e: { eventId: string; processingStatus: string }) => e.processingStatus === 'ACCEPTED',
    );
    const fields = {
      eventId: accepted.eventId,
      providerReference: created.payload.providerReference,
      eventType: 'payment.succeeded' as const,
      amount: '450.000000',
      currency: 'BDT',
    };
    const first = await request('POST', '/integrations/callbacks', signed(fields));
    expect(first.status).toBe(200);
    expect(first.payload.duplicate).toBe(true);
    const second = await request('POST', '/integrations/callbacks', signed({ ...fields, eventId: 'evt-success-002' }));
    expect(second.status).toBe(200);
    expect(second.payload.event.processingStatus).toBe('REJECTED_STATE');
    expect(await db.select().from(customerReceipts).where(eq(customerReceipts.organizationId, fixture.organizationId))).toHaveLength(1);
  });

  it('rejects invalid signatures and unknown references without settling', async () => {
    const pending = await request('POST', '/integrations/payment-requests', {
      invoiceId: fixture.invoiceId,
      amount: '500',
      currency: 'BDT',
      scenario: 'pending',
      idempotencyKey: 'idem-pending-001',
    });
    expect(pending.status).toBe(201);
    expect(pending.payload.status).toBe('AWAITING_CONFIRMATION');

    const invalid = await request('POST', '/integrations/callbacks', {
      eventId: 'evt-invalid-sig',
      providerReference: pending.payload.providerReference,
      eventType: 'payment.succeeded',
      amount: '500.000000',
      currency: 'BDT',
      signature: 'a'.repeat(64),
    });
    expect(invalid.status).toBe(401);

    const mismatch = await request('POST', '/integrations/callbacks', signed({
      eventId: 'evt-amount-mismatch',
      providerReference: pending.payload.providerReference,
      eventType: 'payment.succeeded',
      amount: '501.000000',
      currency: 'BDT',
    }));
    expect(mismatch.status).toBe(200);
    expect(mismatch.payload.event.processingStatus).toBe('REJECTED_MISMATCH');

    const unknown = await request('POST', '/integrations/callbacks', signed({
      eventId: 'evt-unknown-ref',
      providerReference: 'mockpay_does-not-exist',
      eventType: 'payment.succeeded',
      amount: '500.000000',
      currency: 'BDT',
    }));
    expect(unknown.status).toBe(200);
    expect(unknown.payload.event.processingStatus).toBe('REJECTED_UNKNOWN_REFERENCE');

    const events = await request('GET', '/integrations/events');
    expect(events.payload.some((e: { processingStatus: string }) => e.processingStatus === 'REJECTED_INVALID_SIGNATURE')).toBe(true);

    // Confirmation through the exact callback path settles once.
    const confirmed = await request('POST', `/integrations/requests/${pending.payload.id}/confirm`);
    expect(confirmed.status).toBe(200);
    expect(confirmed.payload.event.processingStatus).toBe('ACCEPTED');
    const requests = await db.select().from(paymentRequests).where(eq(paymentRequests.id, pending.payload.id));
    expect(requests[0].status).toBe('SUCCEEDED');
  });

  it('does not settle failure or timeout scenarios and supports eligible replay', async () => {
    const failed = await request('POST', '/integrations/payment-requests', {
      invoiceId: fixture.invoiceId,
      amount: '300',
      currency: 'BDT',
      scenario: 'failure',
      idempotencyKey: 'idem-failure-001',
    });
    expect(failed.status).toBe(201);
    expect(failed.payload.status).toBe('FAILED');

    const timedOut = await request('POST', '/integrations/payment-requests', {
      invoiceId: fixture.invoiceId,
      amount: '250',
      currency: 'BDT',
      scenario: 'timeout',
      idempotencyKey: 'idem-timeout-001',
    });
    expect(timedOut.status).toBe(201);
    expect(timedOut.payload.status).toBe('TIMED_OUT');

    // Invalid-signature events cannot be replayed; valid-signature rejected events can be replayed safely.
    const events = await request('GET', '/integrations/events');
    const badEvent = events.payload.find((e: { processingStatus: string }) => e.processingStatus === 'REJECTED_INVALID_SIGNATURE');
    expect((await request('POST', `/integrations/events/${badEvent.id}/replay`)).status).toBe(400);
    const unknownEvent = events.payload.find((e: { processingStatus: string }) => e.processingStatus === 'REJECTED_UNKNOWN_REFERENCE');
    expect((await request('POST', `/integrations/events/${unknownEvent.id}/replay`)).payload.event.processingStatus).toBe('REJECTED_UNKNOWN_REFERENCE');
  });
});
