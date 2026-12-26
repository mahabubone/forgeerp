import type { PaymentProviderId } from '../../common/config-validation';

export interface PaystationConfig {
  baseUrl: string;
  merchantId: string;
  password: string;
  publicApiUrl: string;
  timeoutMs: number;
}

export class PaymentProviderError extends Error {
  readonly timedOut: boolean;

  constructor(message: string, timedOut = false) {
    super(message);
    this.name = 'PaymentProviderError';
    this.timedOut = timedOut;
  }
}

export function resolvePaymentProviderId(env: Record<string, string | undefined> = process.env): PaymentProviderId {
  const raw = (env.PAYMENT_PROVIDER ?? 'mock_payment').trim().toLowerCase();
  if (raw === 'mock' || raw === 'mock_payment') return 'mock_payment';
  if (raw === 'paystation_sim') return 'paystation_sim';
  throw new Error('Unsupported PAYMENT_PROVIDER; use mock_payment or paystation_sim');
}

export function resolvePaystationConfig(env: Record<string, string | undefined> = process.env): PaystationConfig {
  const baseUrl = (env.PAYSTATION_BASE_URL ?? 'https://ess.mrmeaow.workers.dev/paystation').replace(/\/+$/, '');
  const merchantId = env.PAYSTATION_MERCHANT_ID?.trim();
  const password = env.PAYSTATION_PASSWORD?.trim();
  const publicApiUrl = (env.PUBLIC_API_URL ?? env.RENDER_EXTERNAL_URL ?? '').replace(/\/+$/, '');
  if (!merchantId) throw new PaymentProviderError('PAYSTATION_MERCHANT_ID is not configured');
  if (!password) throw new PaymentProviderError('PAYSTATION_PASSWORD is not configured');
  if (!publicApiUrl) throw new PaymentProviderError('PUBLIC_API_URL is not configured');
  const timeoutRaw = Number(env.PAYSTATION_TIMEOUT_MS ?? 8000);
  const timeoutMs = Number.isFinite(timeoutRaw) && timeoutRaw > 0 ? timeoutRaw : 8000;
  return { baseUrl, merchantId, password, publicApiUrl, timeoutMs };
}

export function paystationCallbackUrl(config: PaystationConfig, token: string): string {
  return `${config.publicApiUrl}/api/v1/integrations/webhooks/paystation?token=${encodeURIComponent(token)}`;
}

export interface InitiatePaystationInput {
  invoiceNumber: string;
  amount: string;
  currency: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  callbackUrl: string;
}

/**
 * PayStation expects `payment_amount` as a positive integer (whole taka).
 * ForgeERP stores exact numeric(18,6) strings, so convert only whole amounts
 * without silently rounding fractional money.
 */
export function toPaystationIntegerAmount(amount: string): string {
  const trimmed = amount.trim();
  if (!/^\d+(?:\.0+)?$/.test(trimmed)) {
    throw new PaymentProviderError('PayStation simulator requires a whole-number payment amount');
  }
  const normalized = trimmed.split('.')[0].replace(/^0+(?=\d)/, '');
  if (normalized === '0') {
    throw new PaymentProviderError('PayStation simulator requires a positive payment amount');
  }
  return normalized;
}

export async function initiatePaystationPayment(
  config: PaystationConfig,
  input: InitiatePaystationInput,
  fetchImpl: typeof fetch = fetch,
): Promise<{ paymentUrl: string; rawStatusCode: string }> {
  const paymentAmount = toPaystationIntegerAmount(input.amount);
  let response: Response;
  try {
    response = await fetchImpl(`${config.baseUrl}/initiate-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        merchantId: config.merchantId,
        password: config.password,
        invoice_number: input.invoiceNumber,
        payment_amount: paymentAmount,
        currency: input.currency,
        cust_name: input.customerName,
        cust_phone: input.customerPhone,
        cust_email: input.customerEmail,
        callback_url: input.callbackUrl,
        pay_with_charge: '0',
        reference: 'ForgeERP portfolio demo',
      }),
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    throw new PaymentProviderError(
      timedOut ? 'PayStation simulator timed out' : 'PayStation simulator is unreachable',
      timedOut,
    );
  }
  if (response.status === 504) {
    throw new PaymentProviderError('PayStation simulator timed out', true);
  }
  const payload = await readJson(response);
  const statusCode = textField(payload, 'status_code', 'statusCode');
  if (!response.ok || (statusCode && statusCode !== '200')) {
    throw new PaymentProviderError('PayStation simulator rejected payment initiation');
  }
  const paymentUrl = textField(payload, 'payment_url', 'paymentUrl');
  if (!paymentUrl) throw new PaymentProviderError('PayStation simulator returned no checkout URL');
  return { paymentUrl, rawStatusCode: statusCode || String(response.status) };
}

export interface PaystationStatusResult {
  state: 'SUCCESS' | 'FAILED' | 'PENDING' | 'UNKNOWN';
  trxId: string;
  invoiceNumber?: string;
  amount?: string;
  currency?: string;
  rawStatus?: string;
}

function textField(payload: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return undefined;
}

function readJson(response: Response): Promise<Record<string, unknown>> {
  return response
    .json()
    .then((value) => (value && typeof value === 'object' ? (value as Record<string, unknown>) : {}))
    .catch(() => ({}));
}

export function normalizePaystationStatus(payload: Record<string, unknown>): PaystationStatusResult {
  // v2 transaction-status wraps the transaction in `data`; IPN is flat.
  const data =
    payload.data && typeof payload.data === 'object'
      ? (payload.data as Record<string, unknown>)
      : payload;
  const pick = (...keys: string[]) => textField(data, ...keys) ?? textField(payload, ...keys);
  const trxId = pick('trx_id', 'trxId', 'transaction_id') ?? '';
  const invoiceNumber = pick('invoice_number', 'invoiceNumber', 'invoice');
  const amount = pick('payment_amount', 'request_amount', 'trx_amount', 'amount', 'total_amount');
  const currency = pick('currency');
  const rawStatus = pick('trx_status', 'trxStatus', 'status', 'payment_status');
  const normalized = (rawStatus ?? '').toLowerCase();
  let state: PaystationStatusResult['state'] = 'UNKNOWN';
  if (['success', 'succeeded', 'completed', 'paid'].includes(normalized)) state = 'SUCCESS';
  else if (['failed', 'fail', 'declined', 'cancelled', 'canceled', 'rejected'].includes(normalized)) state = 'FAILED';
  else if (['processing', 'pending', 'initiated'].includes(normalized)) state = 'PENDING';
  return { state, trxId, invoiceNumber, amount, currency, rawStatus };
}

export async function fetchPaystationStatus(
  config: PaystationConfig,
  trxId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PaystationStatusResult> {
  let response: Response;
  try {
    response = await fetchImpl(`${config.baseUrl}/v2/transaction-status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        merchantId: config.merchantId,
      },
      body: JSON.stringify({ trxId }),
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    throw new PaymentProviderError(
      timedOut ? 'PayStation status check timed out' : 'PayStation status check is unreachable',
      timedOut,
    );
  }
  const payload = await readJson(response);
  const statusCode = textField(payload, 'status_code', 'statusCode');
  if (!response.ok || (statusCode && statusCode !== '200')) {
    throw new PaymentProviderError('PayStation status check failed');
  }
  return normalizePaystationStatus(payload);
}

export interface PaystationIpnFields {
  invoiceNumber?: string;
  trxId?: string;
  status?: PaystationStatusResult['state'];
  rawStatus?: string;
  amount?: string;
  currency?: string;
}

export function extractPaystationIpn(payload: Record<string, unknown>): PaystationIpnFields {
  const normalized = normalizePaystationStatus(payload);
  return {
    invoiceNumber: normalized.invoiceNumber,
    trxId: normalized.trxId || undefined,
    status: normalized.state,
    rawStatus: normalized.rawStatus,
    amount: normalized.amount,
    currency: normalized.currency,
  };
}

const SAFE_IPN_KEYS = new Set([
  'invoice_number',
  'trx_id',
  'trx_status',
  'status',
  'payment_amount',
  'trx_amount',
  'request_amount',
  'currency',
  'payment_method',
  'status_code',
  'reference',
]);

export function sanitizePaystationPayload(payload: Record<string, unknown>): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (!SAFE_IPN_KEYS.has(key)) continue;
    if (typeof value === 'string' && value.length <= 160) result[key] = value;
    else if (typeof value === 'number' && Number.isFinite(value)) result[key] = String(value);
  }
  return result;
}
