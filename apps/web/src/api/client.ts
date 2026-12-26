import { notifyApiUnavailable } from './availability';

export const API_BASE = '/api/v1';

const WAKE_FAILURE_STATUSES = new Set([502, 503, 504]);

async function fetchWithWakeSignal(
  url: string,
  init: RequestInit,
  callerSignal?: AbortSignal,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (!callerSignal?.aborted) notifyApiUnavailable('network');
    throw error;
  }
  if (WAKE_FAILURE_STATUSES.has(response.status)) {
    notifyApiUnavailable('gateway');
  }
  return response;
}

const DEFAULT_ERROR_MESSAGE = 'Something went wrong. Please try again.';

// Cookie-authenticated state changes use a double-submit CSRF token. The token
// is readable from the cookie set by GET /auth/csrf; if the app has not fetched
// it yet, obtain it lazily before the first unsafe request.
const CSRF_COOKIE = 'forgerp_csrf';
const CSRF_HEADER = 'X-CSRF-Token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
let csrfInFlight: Promise<string | null> | null = null;

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null;
  for (const part of document.cookie.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === CSRF_COOKIE) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function ensureCsrfToken(): Promise<string | null> {
  const fromCookie = readCsrfCookie();
  if (fromCookie) return Promise.resolve(fromCookie);
  if (!csrfInFlight) {
    csrfInFlight = (async () => {
      try {
        const response = await fetch(`${API_BASE}/auth/csrf`, { credentials: 'include' });
        if (!response.ok) return null;
        const body = (await response.json()) as { token?: string };
        return body.token ?? null;
      } catch {
        return null;
      }
    })().finally(() => {
      csrfInFlight = null;
    });
  }
  return csrfInFlight;
}

// In-flight POST dedupe: rapid double submissions of the same request share one
// promise. Entries are removed when the request settles, so later retries work.
const inFlightPosts = new Map<string, Promise<unknown>>();

function postKey(path: string, body: unknown): string {
  return `${path}:${body === undefined ? '' : JSON.stringify(body)}`;
}


export class ApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export interface ApiRequestOptions {
  headers?: HeadersInit;
  signal?: AbortSignal;
}

function extractMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim().length > 0) return message;
    if (Array.isArray(message)) {
      const messages = message.filter(
        (entry): entry is string => typeof entry === 'string' && entry.trim().length > 0,
      );
      if (messages.length > 0) return messages.join('. ');
    }
  }
  return `Request failed with status ${status}`;
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function performRequest<T>(
  method: string,
  path: string,
  body?: unknown,
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!SAFE_METHODS.has(method)) {
    const token = await ensureCsrfToken();
    if (token && !headers.has(CSRF_HEADER)) headers.set(CSRF_HEADER, token);
  }

  const response = await fetchWithWakeSignal(
    `${API_BASE}${path}`,
    {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: options.signal,
    },
    options.signal,
  );

  const payload = await parseBody(response);

  if (!response.ok) {
    throw new ApiError(extractMessage(payload, response.status), response.status, payload);
  }

  return payload as T;
}

export function apiRequest<T>(
  method: string,
  path: string,
  body?: unknown,
  options: ApiRequestOptions = {},
): Promise<T> {
  if (method !== 'POST') return performRequest<T>(method, path, body, options);

  const key = postKey(path, body);
  const pending = inFlightPosts.get(key);
  if (pending) return pending as Promise<T>;

  const request = performRequest<T>(method, path, body, options);
  inFlightPosts.set(key, request);
  void request.then(
    () => inFlightPosts.delete(key),
    () => inFlightPosts.delete(key),
  );
  return request;
}

export const api = {
  get: <T>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>('GET', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>('POST', path, body, options),
  patch: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiRequest<T>('PATCH', path, body, options),
  delete: <T>(path: string, options?: ApiRequestOptions) =>
    apiRequest<T>('DELETE', path, undefined, options),
  text: async (path: string, options?: ApiRequestOptions) => {
    const headers = new Headers(options?.headers);
    headers.set('Accept', 'text/csv');
    const response = await fetchWithWakeSignal(
      `${API_BASE}${path}`,
      {
        headers,
        credentials: 'include',
        signal: options?.signal,
      },
      options?.signal,
    );
    if (!response.ok) throw new ApiError(`Request failed with status ${response.status}`, response.status);
    return response.text();
  },
};

/** User-facing message for unexpected errors. Auth failures use a generic message at the form. */
export function getErrorMessage(error: unknown, fallback = DEFAULT_ERROR_MESSAGE): string {
  if (error instanceof ApiError && error.message) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
