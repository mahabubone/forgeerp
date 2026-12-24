import type { SmsProviderId } from '../../common/config-validation';

export interface GotismsConfig {
  baseUrl: string;
  apiKey: string;
  senderId: string;
  timeoutMs: number;
}

export class SmsProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SmsProviderError';
  }
}

export function resolveSmsProviderId(env: Record<string, string | undefined> = process.env): SmsProviderId {
  const raw = (env.SMS_PROVIDER ?? 'none').trim().toLowerCase();
  if (raw === '' || raw === 'none') return 'none';
  if (raw === 'mock' || raw === 'mock_sms') return 'mock';
  if (raw === 'gotisms_sim') return 'gotisms_sim';
  throw new Error('Unsupported SMS_PROVIDER; use none, mock or gotisms_sim');
}

export function resolveGotismsConfig(env: Record<string, string | undefined> = process.env): GotismsConfig {
  const baseUrl = (env.GOTISMS_BASE_URL ?? 'https://ess.mrmeaow.workers.dev/gotisms').replace(/\/+$/, '');
  const apiKey = env.GOTISMS_API_KEY?.trim();
  if (!apiKey) throw new SmsProviderError('GOTISMS_API_KEY is not configured');
  const senderId = env.GOTISMS_SENDER_ID?.trim() || 'NON-MASKING';
  const timeoutRaw = Number(env.GOTISMS_TIMEOUT_MS ?? 8000);
  const timeoutMs = Number.isFinite(timeoutRaw) && timeoutRaw > 0 ? timeoutRaw : 8000;
  return { baseUrl, apiKey, senderId, timeoutMs };
}

export function maskPhone(recipient: string): string {
  const trimmed = recipient.trim();
  if (trimmed.length <= 4) return '****';
  const visibleEnd = trimmed.slice(-3);
  const start = trimmed.startsWith('+') ? trimmed.slice(0, 4) : trimmed.slice(0, 3);
  return `${start}*****${visibleEnd}`;
}

export function normalizeBdPhone(value: string): string {
  // Simulator accepts 017..., 88017... and +88017...; keep fictional demo numbers local-format.
  return value.trim().replace(/^\+?880/, '0');
}

export interface SendSmsInput {
  recipients: string[];
  message: string;
  title: string;
  idempotencyKey: string;
}

export interface SmsSendResult {
  accepted: number;
  rejected: number;
  batchId?: string;
  chargedMinor?: string;
  results: Array<{ msisdn?: string; status?: string; detail?: string }>;
}

export async function sendGotismsSms(
  config: GotismsConfig,
  input: SendSmsInput,
  fetchImpl: typeof fetch = fetch,
): Promise<SmsSendResult> {
  let response: Response;
  try {
    response = await fetchImpl(`${config.baseUrl}/api/messages/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
        'Idempotency-Key': input.idempotencyKey,
      },
      body: JSON.stringify({
        title: input.title,
        recipients: input.recipients,
        senderId: config.senderId,
        message: input.message,
        category: 'transactional',
      }),
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    throw new SmsProviderError(timedOut ? 'GotiSMS simulator timed out' : 'GotiSMS simulator is unreachable');
  }
  let payload: Record<string, unknown> = {};
  try {
    const value: unknown = await response.json();
    if (value && typeof value === 'object') payload = value as Record<string, unknown>;
  } catch {
    payload = {};
  }
  if (!response.ok || payload.statusCode) {
    throw new SmsProviderError('GotiSMS simulator rejected the message');
  }
  const results = Array.isArray(payload.results)
    ? payload.results
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .map((item) => ({
          msisdn: typeof item.msisdn === 'string' ? maskPhone(item.msisdn) : undefined,
          status: typeof item.status === 'string' ? item.status : undefined,
          detail: typeof item.detail === 'string' ? item.detail.slice(0, 80) : undefined,
        }))
    : [];
  const accepted = typeof payload.accepted === 'number' ? payload.accepted : 0;
  const rejected = typeof payload.rejected === 'number' ? payload.rejected : 0;
  if (accepted === 0) {
    throw new SmsProviderError(
      rejected > 0 ? 'GotiSMS simulator rejected all recipients' : 'GotiSMS simulator accepted no recipients',
    );
  }
  return {
    accepted,
    rejected,
    ...(typeof payload.batchId === 'string' ? { batchId: payload.batchId } : {}),
    ...(typeof payload.chargedMinor === 'string' || typeof payload.chargedMinor === 'number'
      ? { chargedMinor: String(payload.chargedMinor) }
      : {}),
    results,
  };
}
