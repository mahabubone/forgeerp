import { describe, expect, it } from 'vitest';
import { signCallback, verifyCallbackSignature, sanitizePayload, type CallbackFields } from './signature';

const SECRET = 'demo-webhook-signing-secret-123';

describe('mock payment callback signatures', () => {
  const input: CallbackFields = {
    eventId: 'evt-001',
    providerReference: 'mockpay-abc',
    eventType: 'payment.succeeded',
    amount: '450.000000',
    currency: 'BDT',
  };

  it('produces a deterministic signature that verifies', () => {
    const signature = signCallback(input, SECRET);
    expect(signature).toMatch(/^[a-f0-9]{64}$/);
    expect(verifyCallbackSignature(input, signature, SECRET)).toBe(true);
  });

  it('rejects tampered fields and wrong secrets', () => {
    const signature = signCallback(input, SECRET);
    expect(verifyCallbackSignature({ ...input, amount: '451.000000' }, signature, SECRET)).toBe(false);
    expect(verifyCallbackSignature(input, signature, 'other-secret')).toBe(false);
    expect(verifyCallbackSignature(input, 'not-hex', SECRET)).toBe(false);
  });

  it('sanitizes payloads for safe persistence', () => {
    const clean = sanitizePayload({ ...input, cardNumber: '4111', apiKey: 'sk_live' });
    expect(clean).toEqual({
      eventId: 'evt-001',
      providerReference: 'mockpay-abc',
      eventType: 'payment.succeeded',
      amount: '450.000000',
      currency: 'BDT',
    });
  });
});
