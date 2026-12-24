import { createHmac, timingSafeEqual } from 'node:crypto';

export interface CallbackFields {
  eventId: string;
  providerReference: string;
  eventType: 'payment.succeeded' | 'payment.failed';
  amount: string;
  currency: string;
}

const ALLOWED_KEYS = new Set([
  'eventId',
  'providerReference',
  'eventType',
  'amount',
  'currency',
  'status',
  'result',
]);

export function signCallback(fields: CallbackFields, secret: string): string {
  const message = [
    fields.eventId,
    fields.providerReference,
    fields.eventType,
    fields.amount,
    fields.currency,
  ].join('.');
  return createHmac('sha256', secret).update(message).digest('hex');
}

export function verifyCallbackSignature(
  fields: CallbackFields,
  signature: string,
  secret: string,
): boolean {
  if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = Buffer.from(signCallback(fields, secret), 'hex');
  const supplied = Buffer.from(signature, 'hex');
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

/** Keep only known, non-sensitive event fields for persisted inspection. */
export function sanitizePayload(input: Record<string, unknown>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (ALLOWED_KEYS.has(key) && typeof value === 'string' && value.length <= 128) {
      result[key] = value;
    }
  }
  return result;
}
