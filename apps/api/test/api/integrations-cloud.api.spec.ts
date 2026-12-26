import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { db } from '../../src/db/client';
import { customerReceipts, integrationEvents, journals, paymentRequests, smsDeliveries } from '../../src/db/schema';
import { resetDatabase } from '../helpers';
import { CookieJar, createTestApp } from './helpers';
import { seedIntegrationFixture, type IntegrationFixture } from '../helpers/integrations-fixture';

let app: INestApplication;
let base: string;
let fixture: IntegrationFixture;
const jar = new CookieJar();
const originalFetch = globalThis.fetch;

let paystationMode: 'initiate-success' | 'initiate-timeout' | 'initiate-reject' = 'initiate-success';
let lastCallbackUrl = '';
let paystationStatusPayload: Record<string, unknown> = {};
let statusCalls = 0;
let smsAccepted = true;
let smsCalls = 0;
const envBefore: Record<string, string | undefined> = {};

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function request(method: string, path: string, body?: unknown, cookie = jar) {
  const headers: Record<string, string> = { ...cookie.header() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await originalFetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  cookie.capture(response);
  const text = await response.text();
  return { status: response.status, payload: text ? JSON.parse(text) : undefined };
}

async function webhook(token: string, body: unknown) {
  const response = await originalFetch(`${base}/integrations/webhooks/paystation?token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, payload: text ? JSON.parse(text) : undefined };
}

beforeAll(async () => {
  for (const key of [
    'PAYMENT_PROVIDER',
    'PAYSTATION_MERCHANT_ID',
    'PAYSTATION_PASSWORD',
    'PAYSTATION_BASE_URL',
    'PUBLIC_API_URL',
    'SMS_PROVIDER',
    'GOTISMS_API_KEY',
    'GOTISMS_BASE_URL',
    'GOTISMS_SENDER_ID',
    'DEMO_SMS_RECIPIENT',
  ]) {
    envBefore[key] = process.env[key];
  }
  Object.assign(process.env, {
    PAYMENT_PROVIDER: 'paystation_sim',
    PAYSTATION_MERCHANT_ID: '104-test',
    PAYSTATION_PASSWORD: 'fake-password',
    PAYSTATION_BASE_URL: 'https://ess.mrmeaow.workers.dev/paystation',
    PUBLIC_API_URL: 'https://forgerp-api.onrender.com',
    SMS_PROVIDER: 'gotisms_sim',
    GOTISMS_API_KEY: 'gs_live_sim_ess_0001',
    GOTISMS_BASE_URL: 'https://ess.mrmeaow.workers.dev/gotisms',
    GOTISMS_SENDER_ID: 'GOTITEST',
    DEMO_SMS_RECIPIENT: '01700000123',
  });

  globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith('https://ess.mrmeaow.workers.dev/paystation/initiate-payment')) {
      const body = JSON.parse(String(init?.body)) as Record<string, string>;
      lastCallbackUrl = body.callback_url;
      if (!/^\d+$/.test(body.payment_amount ?? '')) {
        return jsonResponse(200, { status_code: '400', message: 'Invalid payment_amount. Expected a positive integer.' });
      }
      if (paystationMode === 'initiate-timeout') return jsonResponse(504, {});
      if (paystationMode === 'initiate-reject') {
        return jsonResponse(200, { status_code: '1008', message: 'rejected' });
      }
      return jsonResponse(200, {
        status_code: '200',
        payment_url: 'https://ess.mrmeaow.workers.dev/paystation/checkout/simulated-1',
      });
    }
    if (url.startsWith('https://ess.mrmeaow.workers.dev/paystation/v2/transaction-status')) {
      statusCalls += 1;
      return jsonResponse(200, paystationStatusPayload);
    }
    if (url.startsWith('https://ess.mrmeaow.workers.dev/gotisms/api/messages/send')) {
      smsCalls += 1;
      if (!smsAccepted) return jsonResponse(500, { message: 'sim down' });
      return jsonResponse(200, {
        accepted: 1,
        rejected: 0,
        batchId: `batch-${smsCalls}`,
        chargedMinor: '40',
        results: [{ msisdn: '01700000123', status: 'sent' }],
      });
    }
    return originalFetch(input, init);
  }) as unknown as typeof fetch;

  await resetDatabase();
  const created = await createTestApp();
  app = created.app;
  base = created.base;
  fixture = await seedIntegrationFixture();
  const [user] = await db.select().from((await import('../../src/db/schema')).users).where(
    eq((await import('../../src/db/schema')).users.id, fixture.userId),
  );
  expect((await request('POST', '/auth/login', { email: user.email, password: 'Password!123' })).status).toBe(200);
});

beforeEach(() => {
  paystationMode = 'initiate-success';
  statusCalls = 0;
  smsCalls = 0;
  smsAccepted = true;
  paystationStatusPayload = {};
});

afterAll(async () => {
  globalThis.fetch = originalFetch;
  for (const [key, value] of Object.entries(envBefore)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await app?.close();
});

function tokenFromLastCallback(): string {
  const url = new URL(lastCallbackUrl);
  return url.searchParams.get('token') ?? '';
}

describe('cloud ESS integration simulator API', () => {
  it('reports PayStation and GotiSMS provider status', async () => {
    const res = await request('GET', '/integrations/providers');
    expect(res.status).toBe(200);
    expect(res.payload.provider).toBe('paystation_sim');
    expect(res.payload.paymentProvider).toBe('paystation_sim');
    expect(res.payload.smsProvider).toBe('gotisms_sim');
    expect(res.payload.simulated).toBe(true);
  });

  it('creates a hosted PayStation checkout link with idempotency and callback token', async () => {
    const created = await request('POST', '/integrations/payment-requests', {
      invoiceId: fixture.invoiceId,
      amount: '450',
      currency: 'BDT',
      scenario: 'hosted',
      idempotencyKey: 'cloud-request-1',
    });
    expect(created.status).toBe(201);
    expect(created.payload.provider).toBe('paystation_sim');
    expect(created.payload.status).toBe('PENDING');
    expect(created.payload.checkoutUrl).toContain('/paystation/checkout/simulated-1');
    expect(created.payload.callbackTokenHash).toBeUndefined();
    expect(lastCallbackUrl).toBe(
      `https://forgerp-api.onrender.com/api/v1/integrations/webhooks/paystation?token=${encodeURIComponent(tokenFromLastCallback())}`,
    );
    const repeat = await request('POST', '/integrations/payment-requests', {
      invoiceId: fixture.invoiceId,
      amount: '450',
      currency: 'BDT',
      scenario: 'hosted',
      idempotencyKey: 'cloud-request-1',
    });
    expect(repeat.status).toBe(201);
    expect(repeat.payload.id).toBe(created.payload.id);
  });

  it('rejects invalid callback tokens and verifies via status v2 before settling exactly once', async () => {
    const created = await request('POST', '/integrations/payment-requests', {
      invoiceId: fixture.invoiceId,
      amount: '300.000000',
      currency: 'BDT',
      scenario: 'hosted',
      idempotencyKey: 'cloud-request-2',
    });
    expect(created.status).toBe(201);
    const token = tokenFromLastCallback();
    expect((await webhook('wrong-token', { trx_id: 'TRX-2' })).status).toBe(401);

    paystationStatusPayload = {
      status_code: '200',
      status: 'success',
      message: 'Transaction found',
      data: {
        invoice_number: created.payload.providerReference,
        trx_status: 'success',
        trx_id: 'TRX-2',
        trx_amount: 300,
        request_amount: '300.00',
        payment_amount: '300.00',
      },
    };
    const callback = await webhook(token, {
      invoice_number: created.payload.providerReference,
      trx_id: 'TRX-2',
      trx_status: 'Success',
      payment_amount: '300',
      currency: 'BDT',
    });
    expect(callback.status).toBe(200);
    expect(callback.payload.event.processingStatus).toBe('ACCEPTED');
    expect(statusCalls).toBe(1);

    const [requestRow] = await db
      .select()
      .from(paymentRequests)
      .where(eq(paymentRequests.id, created.payload.id));
    expect(requestRow.status).toBe('SUCCEEDED');
    expect(requestRow.receiptId).toBeTruthy();
    expect(requestRow.journalId).toBeTruthy();
    expect(requestRow.providerTrxId).toBe('TRX-2');

    const receipts = await db
      .select()
      .from(customerReceipts)
      .where(eq(customerReceipts.organizationId, fixture.organizationId));
    const postedJournals = await db
      .select()
      .from(journals)
      .where(
        and(
          eq(journals.organizationId, fixture.organizationId),
          eq(journals.sourceType, 'paystation_payment_request'),
        ),
      );
    expect(receipts).toHaveLength(1);
    expect(postedJournals).toHaveLength(1);
    expect(postedJournals[0].status).toBe('POSTED');

    const deliveries = await db
      .select()
      .from(smsDeliveries)
      .where(eq(smsDeliveries.organizationId, fixture.organizationId));
    expect(deliveries).toHaveLength(1);
    expect(deliveries[0].status).toBe('SENT');
    expect(deliveries[0].provider).toBe('gotisms_sim');
    expect(deliveries[0].recipient).toContain('*****');
    expect(deliveries[0].providerReference).toBe('batch-1');
    expect(smsCalls).toBe(1);

    // Duplicate IPN replay: no additional settlement, no second status call or SMS.
    const duplicate = await webhook(token, {
      invoice_number: created.payload.providerReference,
      trx_id: 'TRX-2',
      trx_status: 'Success',
      payment_amount: '300',
      currency: 'BDT',
    });
    expect(duplicate.status).toBe(200);
    expect(duplicate.payload.duplicate).toBe(true);
    expect(await db.select().from(customerReceipts).where(eq(customerReceipts.organizationId, fixture.organizationId))).toHaveLength(1);
    expect(statusCalls).toBe(1);
    expect(smsCalls).toBe(1);

    const trial = await request('GET', '/reports/trial-balance');
    expect(trial.status).toBe(200);
    expect(trial.payload.balanced).toBe(true);
  });

  it('records mismatched verification without settling and handles provider timeout at creation', async () => {
    const mismatchRequest = await request('POST', '/integrations/payment-requests', {
      invoiceId: fixture.invoiceId,
      amount: '100',
      currency: 'BDT',
      scenario: 'hosted',
      idempotencyKey: 'cloud-request-3',
    });
    expect(mismatchRequest.status).toBe(201);
    const token = tokenFromLastCallback();
    paystationStatusPayload = {
      status_code: '200',
      data: {
        trx_id: 'TRX-3',
        invoice_number: mismatchRequest.payload.providerReference,
        trx_status: 'success',
        payment_amount: '101',
      },
    };
    const mismatch = await webhook(token, {
      invoice_number: mismatchRequest.payload.providerReference,
      trx_id: 'TRX-3',
      trx_status: 'Success',
      payment_amount: '100',
      currency: 'BDT',
    });
    expect(mismatch.status).toBe(200);
    expect(mismatch.payload.event.processingStatus).toBe('REJECTED_MISMATCH');
    const [stillPending] = await db
      .select()
      .from(paymentRequests)
      .where(eq(paymentRequests.id, mismatchRequest.payload.id));
    expect(stillPending.status).toBe('PENDING');
    expect(stillPending.receiptId).toBeNull();
    const events = await db
      .select()
      .from(integrationEvents)
      .where(eq(integrationEvents.eventId, 'paystation:TRX-3'));
    expect(events).toHaveLength(1);

    paystationMode = 'initiate-timeout';
    const timeout = await request('POST', '/integrations/payment-requests', {
      invoiceId: fixture.invoiceId,
      amount: '888',
      currency: 'BDT',
      scenario: 'hosted',
      idempotencyKey: 'cloud-request-timeout',
    });
    expect(timeout.status).toBe(201);
    expect(timeout.payload.status).toBe('TIMED_OUT');
    expect(timeout.payload.checkoutUrl).toBeNull();
    expect(timeout.payload.receiptId).toBeNull();
  });
});
