import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_HEALTH_PATH, probeApiHealth } from './health';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function hangingFetch() {
  return vi.fn((_input: string | URL | Request, init?: RequestInit) => {
    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) return;
      if (signal.aborted) {
        reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
        return;
      }
      signal.addEventListener(
        'abort',
        () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })),
        { once: true },
      );
    });
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('probeApiHealth', () => {
  it('returns metadata when the liveness endpoint is healthy', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { status: 'ok', commit: 'abc123', demoMode: true }));

    const result = await probeApiHealth({ fetchImpl: fetchImpl as unknown as typeof fetch });

    expect(result).toEqual({ ok: true, commit: 'abc123', demoMode: true });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(API_HEALTH_PATH);
    expect(url).toBe('/api/v1/health/live');
    expect(init.method).toBe('GET');
    expect(init.cache).toBe('no-store');
    expect(init.credentials).toBe('omit');
    expect(new Headers(init.headers).get('Accept')).toBe('application/json');
  });

  it.each([
    [503, { status: 'error' }],
    [504, { status: 'error' }],
    [404, { status: 'error' }],
  ])('treats HTTP %s as not ready', async (status, body) => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(status, body));
    const result = await probeApiHealth({ fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(result).toEqual({ ok: false, reason: 'http', status });
  });

  it('rejects malformed JSON and response bodies without status ok', async () => {
    const malformed = vi.fn().mockResolvedValue(new Response('<html>proxy page</html>', { status: 200 }));
    expect(await probeApiHealth({ fetchImpl: malformed as unknown as typeof fetch })).toEqual({
      ok: false,
      reason: 'invalid',
    });

    const wrongBody = vi.fn().mockResolvedValue(jsonResponse(200, { status: 'degraded' }));
    expect(await probeApiHealth({ fetchImpl: wrongBody as unknown as typeof fetch })).toEqual({
      ok: false,
      reason: 'invalid',
    });

    const emptyBody = vi.fn().mockResolvedValue(jsonResponse(200, {}));
    expect(await probeApiHealth({ fetchImpl: emptyBody as unknown as typeof fetch })).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });

  it('classifies network errors', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await probeApiHealth({ fetchImpl: fetchImpl as unknown as typeof fetch })).toEqual({
      ok: false,
      reason: 'network',
    });
  });

  it('times out a hanging attempt and aborts the request', async () => {
    const fetchImpl = hangingFetch();

    const result = await probeApiHealth({
      fetchImpl: fetchImpl as unknown as typeof fetch,
      timeoutMs: 20,
    });

    expect(result).toEqual({ ok: false, reason: 'timeout' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('reports an external abort without waiting for the attempt timeout', async () => {
    const fetchImpl = hangingFetch();
    const controller = new AbortController();

    const pending = probeApiHealth({
      fetchImpl: fetchImpl as unknown as typeof fetch,
      timeoutMs: 5_000,
      signal: controller.signal,
    });
    controller.abort();

    expect(await pending).toEqual({ ok: false, reason: 'aborted' });
  });
});
