export const API_HEALTH_PATH = '/api/v1/health/live';

export type ApiHealthProbeResult =
  | { ok: true; commit: string | null; demoMode: boolean }
  | { ok: false; reason: 'timeout' | 'network' | 'http' | 'invalid' | 'aborted'; status?: number };

export interface ProbeApiHealthOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

function parseHealthBody(body: unknown): { commit: string | null; demoMode: boolean } | null {
  if (!body || typeof body !== 'object') return null;
  const candidate = body as { status?: unknown; commit?: unknown; demoMode?: unknown };
  if (candidate.status !== 'ok') return null;
  return {
    commit: typeof candidate.commit === 'string' ? candidate.commit : null,
    demoMode: candidate.demoMode === true,
  };
}

/**
 * Probe the lightweight liveness endpoint (no DB/Redis checks).
 * Returns a typed result rather than throwing so the wake gate can keep retrying.
 */
export async function probeApiHealth({
  timeoutMs = 8_000,
  signal,
  fetchImpl = fetch,
}: ProbeApiHealthOptions = {}): Promise<ApiHealthProbeResult> {
  const controller = new AbortController();
  let timedOut = false;
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) return { ok: false, reason: 'aborted' };
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(API_HEALTH_PATH, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'omit',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      return { ok: false, reason: 'http', status: response.status };
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      return { ok: false, reason: 'invalid' };
    }
    const parsed = parseHealthBody(body);
    if (!parsed) return { ok: false, reason: 'invalid' };
    return { ok: true, ...parsed };
  } catch {
    if (timedOut) return { ok: false, reason: 'timeout' };
    if (signal?.aborted) return { ok: false, reason: 'aborted' };
    return { ok: false, reason: 'network' };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}
