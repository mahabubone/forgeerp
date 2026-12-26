import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, getErrorMessage } from './client';
import { subscribeApiUnavailable } from './availability';

const CSRF_TOKEN = 'abcdefghijklmnop';


afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function mockResponse(status: number, payload: unknown, stringify = true) {
  const body =
    status === 204 ? null : stringify ? JSON.stringify(payload) : String(payload ?? '');
  const fetchMock = vi.fn().mockResolvedValue(new Response(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('api client', () => {
  it('prefixes paths, includes credentials and parses JSON', async () => {
    const fetchMock = mockResponse(200, { ok: true });
    const result = await api.get<{ ok: boolean }>('/auth/me');

    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/auth/me');
    expect(init.method).toBe('GET');
    expect(init.credentials).toBe('include');
    expect((init.headers as Headers).get('Accept')).toBe('application/json');
  });

  it('serializes JSON bodies for post and patch helpers', async () => {
    const fetchMock = mockResponse(201, { id: 'role-1' });
    await api.post('/roles', { name: 'Viewer', permissions: ['role.view'] });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBe(JSON.stringify({ name: 'Viewer', permissions: ['role.view'] }));
    expect((init.headers as Headers).get('Content-Type')).toBe('application/json');

    mockResponse(200, { id: 'role-1' });
    await api.patch('/roles/role-1', { name: 'Manager' });
    const patchInit = vi.mocked(fetch).mock.calls[0][1] as RequestInit;
    expect(patchInit.method).toBe('PATCH');
  });

  it('sends the CSRF token on unsafe methods but not on reads', async () => {
    const postFetch = mockResponse(200, { ok: true });
    await api.post('/auth/login', { email: 'a@b.com' });
    const [, init] = postFetch.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Headers).get('X-CSRF-Token')).toBe(CSRF_TOKEN);

    const getFetch = mockResponse(200, { ok: true });
    await api.get('/auth/me');
    const [, getInit] = getFetch.mock.calls[0] as [string, RequestInit];
    expect((getInit.headers as Headers).get('X-CSRF-Token')).toBeNull();
  });

  it('sends DELETE requests without a body', async () => {
    const fetchMock = mockResponse(204, null);
    await expect(api.delete('/units/conversions/c1')).resolves.toBeUndefined();

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/v1/units/conversions/c1');
    expect(init.method).toBe('DELETE');
    expect(init.body).toBeUndefined();
  });

  it('deduplicates identical in-flight POSTs', async () => {
    let resolveFetch: ((response: Response) => void) | undefined;
    const fetchMock = vi.fn().mockImplementation(
      () => new Promise<Response>((resolve) => { resolveFetch = resolve; }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const first = api.post('/purchase-orders', { quantity: '1' });
    const second = api.post('/purchase-orders', { quantity: '1' });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    resolveFetch?.(new Response(JSON.stringify({ id: 'po-1' }), { status: 201 }));
    await expect(Promise.all([first, second])).resolves.toEqual([{ id: 'po-1' }, { id: 'po-1' }]);

    // After settlement a later identical POST is a new request.
    const laterFetch = mockResponse(201, { id: 'po-2' });
    await api.post('/purchase-orders', { quantity: '1' });
    expect(laterFetch).toHaveBeenCalledTimes(1);
  });

  it('extracts a Nest-style error message and status', async () => {
    mockResponse(401, {
      statusCode: 401,
      message: 'Invalid credentials',
      error: 'Unauthorized',
    });

    await expect(api.post('/auth/login', { email: 'a@b.com', password: 'wrong' })).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      message: 'Invalid credentials',
    });
  });

  it('joins validation message arrays into a single message', async () => {
    mockResponse(400, {
      statusCode: 400,
      message: ['name must be a string', 'permissions must be an array'],
      error: 'Bad Request',
    });

    await expect(api.post('/roles', {})).rejects.toMatchObject({
      message: 'name must be a string. permissions must be an array',
    });
  });

  it('falls back to a generic message when the error body is not JSON', async () => {
    mockResponse(500, '<html>Server Error</html>', false);

    try {
      await api.get('/roles');
      throw new Error('Expected api.get to reject');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(500);
      expect((error as ApiError).message).toBe('Request failed with status 500');
    }
  });

  it('provides a safe fallback for unknown errors', () => {
    expect(getErrorMessage(undefined)).toBe('Something went wrong. Please try again.');
    expect(getErrorMessage(new ApiError('Not allowed', 403))).toBe('Not allowed');
  });
});

describe('api availability signal', () => {
  it('signals network failures and gateway wake errors', async () => {
    const events: string[] = [];
    const unsubscribe = subscribeApiUnavailable((reason) => events.push(reason));
    try {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
      await expect(api.get('/roles')).rejects.toThrow('Failed to fetch');
      expect(events).toEqual(['network']);

      mockResponse(503, { statusCode: 503, message: 'Service unavailable' });
      await expect(api.get('/roles')).rejects.toMatchObject({ status: 503 });
      expect(events).toEqual(['network', 'gateway']);

      mockResponse(504, { statusCode: 504, message: 'Gateway timeout' });
      await expect(api.get('/roles')).rejects.toMatchObject({ status: 504 });
      expect(events).toEqual(['network', 'gateway', 'gateway']);

      mockResponse(502, '<html>Bad gateway</html>', false);
      await expect(api.text('/reports/export')).rejects.toMatchObject({ status: 502 });
      expect(events).toEqual(['network', 'gateway', 'gateway', 'gateway']);
    } finally {
      unsubscribe();
    }
  });

  it('does not signal wake for normal API errors or caller aborts', async () => {
    const listener = vi.fn();
    const unsubscribe = subscribeApiUnavailable(listener);
    try {
      for (const status of [400, 401, 403, 404, 409, 422, 500]) {
        mockResponse(status, { statusCode: status, message: 'API response' });
        await expect(api.get('/roles')).rejects.toBeInstanceOf(ApiError);
      }

      vi.stubGlobal(
        'fetch',
        vi.fn((_input: string | URL | Request, init?: RequestInit) => {
          return new Promise<Response>((_resolve, reject) => {
            const signal = init?.signal;
            if (signal?.aborted) {
              reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
              return;
            }
            signal?.addEventListener(
              'abort',
              () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })),
              { once: true },
            );
          });
        }),
      );
      const controller = new AbortController();
      const pending = api.get('/roles', { signal: controller.signal });
      await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
      controller.abort();
      await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
      expect(listener).not.toHaveBeenCalled();
    } finally {
      unsubscribe();
    }
  });
});
