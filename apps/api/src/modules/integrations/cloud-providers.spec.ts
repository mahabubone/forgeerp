import { describe, expect, it, vi } from 'vitest';
import {
  PaymentProviderError,
  extractPaystationIpn,
  fetchPaystationStatus,
  initiatePaystationPayment,
  normalizePaystationStatus,
  paystationCallbackUrl,
  resolvePaystationConfig,
  resolvePaymentProviderId,
  sanitizePaystationPayload,
  toPaystationIntegerAmount,
} from './payment-provider';
import {
  maskPhone,
  normalizeBdPhone,
  resolveGotismsConfig,
  resolveSmsProviderId,
  sendGotismsSms,
  SmsProviderError,
} from './sms-provider';

function response(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('ESS payment provider adapter', () => {
  const env = {
    PAYMENT_PROVIDER: 'paystation_sim',
    PAYSTATION_MERCHANT_ID: '104-test',
    PAYSTATION_PASSWORD: 'fake-password',
    PUBLIC_API_URL: 'https://forgerp-api.onrender.com',
    PAYSTATION_TIMEOUT_MS: '1500',
  };

  it('resolves providers and rejects real/unknown names', () => {
    expect(resolvePaymentProviderId({})).toBe('mock_payment');
    expect(resolvePaymentProviderId({ PAYMENT_PROVIDER: 'paystation_sim' })).toBe('paystation_sim');
    expect(() => resolvePaymentProviderId({ PAYMENT_PROVIDER: 'paystation' })).toThrow('Unsupported PAYMENT_PROVIDER');
  });

  it('builds config, callback URL and requires fake credentials', () => {
    const config = resolvePaystationConfig(env);
    expect(config.baseUrl).toBe('https://ess.mrmeaow.workers.dev/paystation');
    expect(paystationCallbackUrl(config, 'tok en')).toBe(
      'https://forgerp-api.onrender.com/api/v1/integrations/webhooks/paystation?token=tok%20en',
    );
    expect(() => resolvePaystationConfig({})).toThrow('PAYSTATION_MERCHANT_ID');
    expect(() => resolvePaystationConfig({ ...env, PAYSTATION_PASSWORD: '' })).toThrow('PAYSTATION_PASSWORD');
    expect(() => resolvePaystationConfig({ ...env, PUBLIC_API_URL: '' })).toThrow('PUBLIC_API_URL');
  });

  it('initiates payment with expected fields and handles timeouts/errors', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.merchantId).toBe('104-test');
      expect(body.password).toBe('fake-password');
      expect(body.invoice_number).toBe('PS-1');
      expect(body.payment_amount).toBe('450');
      expect(body.currency).toBe('BDT');
      expect(body.callback_url).toContain('/api/v1/integrations/webhooks/paystation?token=');
      return response(200, { status_code: '200', payment_url: 'https://sim/checkout/1' });
    });
    const result = await initiatePaystationPayment(resolvePaystationConfig(env), {
      invoiceNumber: 'PS-1',
      amount: '450.000000',
      currency: 'BDT',
      customerName: 'Demo Customer',
      customerPhone: '01700000123',
      customerEmail: 'demo@example.com',
      callbackUrl: 'https://forgerp-api.onrender.com/api/v1/integrations/webhooks/paystation?token=abc',
    }, fetchImpl as unknown as typeof fetch);
    expect(result.paymentUrl).toBe('https://sim/checkout/1');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(toPaystationIntegerAmount('450.000000')).toBe('450');
    expect(() => toPaystationIntegerAmount('450.500000')).toThrow('whole-number');
    expect(() => toPaystationIntegerAmount('0.000000')).toThrow('positive');

    const timeoutFetch = vi.fn(async () => response(504, {}));
    await expect(
      initiatePaystationPayment(resolvePaystationConfig(env), {
        invoiceNumber: 'PS-2', amount: '888', currency: 'BDT', customerName: 'C',
        customerPhone: '01700000123', customerEmail: 'demo@example.com', callbackUrl: 'https://cb',
      }, timeoutFetch as unknown as typeof fetch),
    ).rejects.toMatchObject({ name: 'PaymentProviderError', timedOut: true });

    const rejectFetch = vi.fn(async () => response(200, { status_code: '1008', message: 'bad merchant' }));
    await expect(
      initiatePaystationPayment(resolvePaystationConfig(env), {
        invoiceNumber: 'PS-3', amount: '10', currency: 'BDT', customerName: 'C',
        customerPhone: '01700000123', customerEmail: 'demo@example.com', callbackUrl: 'https://cb',
      }, rejectFetch as unknown as typeof fetch),
    ).rejects.toBeInstanceOf(PaymentProviderError);
  });

  it('queries v2 transaction status with merchantId header and normalizes outcomes', async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toContain('/v2/transaction-status');
      expect((init?.headers as Record<string, string>).merchantId).toBe('104-test');
      expect(JSON.parse(String(init?.body))).toEqual({ trxId: 'TRX1' });
      return response(200, {
        status_code: '200',
        trx_id: 'TRX1',
        invoice_number: 'PS-1',
        trx_status: 'success',
        payment_amount: '450',
        currency: 'BDT',
      });
    });
    const status = await fetchPaystationStatus(resolvePaystationConfig(env), 'TRX1', fetchImpl as unknown as typeof fetch);
    expect(status).toEqual({
      state: 'SUCCESS',
      trxId: 'TRX1',
      invoiceNumber: 'PS-1',
      amount: '450',
      currency: 'BDT',
      rawStatus: 'success',
    });
    expect(normalizePaystationStatus({ trx_status: 'Failed' }).state).toBe('FAILED');
    expect(normalizePaystationStatus({ trx_status: 'processing' }).state).toBe('PENDING');
    expect(normalizePaystationStatus({ status: 'unknown' }).state).toBe('UNKNOWN');
    const nested = normalizePaystationStatus({
      status_code: '200',
      data: {
        invoice_number: 'PS-9',
        trx_id: 'TRX9',
        trx_status: 'success',
        trx_amount: 99,
        payment_amount: '99.00',
      },
    });
    expect(nested).toMatchObject({
      state: 'SUCCESS',
      trxId: 'TRX9',
      invoiceNumber: 'PS-9',
      amount: '99.00',
    });
  });

  it('extracts and sanitizes IPN fields', () => {
    const ipn = extractPaystationIpn({
      invoice_number: 'PS-1', trx_id: 'TRX1', trx_status: 'Success',
      payment_amount: '450', currency: 'BDT', status_code: '200',
    });
    expect(ipn).toMatchObject({
      invoiceNumber: 'PS-1', trxId: 'TRX1', status: 'SUCCESS', amount: '450', currency: 'BDT',
    });
    const safe = sanitizePaystationPayload({
      invoice_number: 'PS-1', trx_id: 'TRX1', password: 'leak', nested: { secret: 'x' }, payment_amount: 450,
    });
    expect(safe).toEqual({ invoice_number: 'PS-1', trx_id: 'TRX1', payment_amount: '450' });
  });
});

describe('ESS GotiSMS provider adapter', () => {
  const env = {
    SMS_PROVIDER: 'gotisms_sim',
    GOTISMS_API_KEY: 'gs_live_sim_ess_0001',
    GOTISMS_SENDER_ID: 'GOTITEST',
    GOTISMS_BASE_URL: 'https://ess.mrmeaow.workers.dev/gotisms',
  };

  it('resolves provider/config, masks recipients and normalizes numbers', () => {
    expect(resolveSmsProviderId({})).toBe('none');
    expect(resolveSmsProviderId({ SMS_PROVIDER: 'gotisms_sim' })).toBe('gotisms_sim');
    expect(() => resolveSmsProviderId({ SMS_PROVIDER: 'twilio' })).toThrow('Unsupported SMS_PROVIDER');
    const config = resolveGotismsConfig(env);
    expect(config.baseUrl).toBe('https://ess.mrmeaow.workers.dev/gotisms');
    expect(() => resolveGotismsConfig({})).toThrow('GOTISMS_API_KEY');
    expect(maskPhone('01712345678')).toBe('017*****678');
    expect(normalizeBdPhone('+8801712345678')).toBe('01712345678');
    expect(normalizeBdPhone('8801712345678')).toBe('01712345678');
  });

  it('sends transactional SMS with idempotency and bearer auth', async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe('https://ess.mrmeaow.workers.dev/gotisms/api/messages/send');
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe('Bearer gs_live_sim_ess_0001');
      expect(headers['Idempotency-Key']).toBe('receipt-1');
      expect(JSON.parse(String(init?.body))).toEqual({
        title: 'ForgeERP simulated receipt',
        recipients: ['01700000123'],
        senderId: 'GOTITEST',
        message: 'ForgeERP simulated receipt: invoice INV-1 paid 450.000000 BDT.',
        category: 'transactional',
      });
      return response(200, {
        accepted: 1,
        rejected: 0,
        batchId: 'batch-1',
        chargedMinor: '40',
        results: [{ msisdn: '01700000123', status: 'sent' }],
      });
    });
    const result = await sendGotismsSms(resolveGotismsConfig(env), {
      recipients: ['01700000123'],
      message: 'ForgeERP simulated receipt: invoice INV-1 paid 450.000000 BDT.',
      title: 'ForgeERP simulated receipt',
      idempotencyKey: 'receipt-1',
    }, fetchImpl as unknown as typeof fetch);
    expect(result.accepted).toBe(1);
    expect(result.batchId).toBe('batch-1');
    expect(result.results[0].msisdn).toContain('*****');
  });

  it('surfaces provider rejection without leaking credentials', async () => {
    const rejectFetch = vi.fn(async () => response(200, { statusCode: 401, message: 'bad key' }));
    await expect(
      sendGotismsSms(resolveGotismsConfig(env), {
        recipients: ['01700000123'], message: 'x', title: 't', idempotencyKey: 'k',
      }, rejectFetch as unknown as typeof fetch),
    ).rejects.toBeInstanceOf(SmsProviderError);
    const zeroFetch = vi.fn(async () => response(200, { accepted: 0, rejected: 1, results: [] }));
    await expect(
      sendGotismsSms(resolveGotismsConfig(env), {
        recipients: ['01700000000'], message: 'x', title: 't', idempotencyKey: 'k2',
      }, zeroFetch as unknown as typeof fetch),
    ).rejects.toThrow('rejected all recipients');
  });
});
