import { tokenStore } from '@/lib/secure-store';

import type { ErrorEnvelope } from './types';

const REQUEST_TIMEOUT_MS = 20_000;

/** Codes the client invents for failures that never produced an API envelope. */
export type ClientErrorCode = 'network_error' | 'server_error' | 'unknown_error';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors: Record<string, string[]>;
  readonly retryAfter: number | null;

  constructor(init: {
    status: number;
    code: string;
    message: string;
    errors?: Record<string, string[]>;
    retryAfter?: number | null;
  }) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.errors = init.errors ?? {};
    this.retryAfter = init.retryAfter ?? null;
  }

  /** No response at all: offline, DNS, timeout. */
  get isNetwork(): boolean {
    return this.code === 'network_error';
  }
}

let unauthorizedHandler: (() => void) | null = null;

/** The AuthProvider registers what happens on a 401 from an authenticated call. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'DELETE' | 'PATCH' | 'PUT';
  body?: unknown;
  /** Send the bearer token and treat a 401 as "signed out". Defaults to true. */
  auth?: boolean;
};

function baseUrl(): string {
  return (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
}

function isEnvelope(value: unknown): value is ErrorEnvelope {
  return typeof value === 'object' && value !== null;
}

/**
 * The single fetch wrapper. Returns `data` from the `{ data }` envelope (undefined on 204) and throws
 * `ApiError` otherwise. Never logs request or response bodies: they hold passwords, codes and tokens.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let sentToken: string | null = null;
  if (auth) {
    sentToken = await tokenStore.get();
    if (sentToken) headers.Authorization = `Bearer ${sentToken}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError({ status: 0, code: 'network_error', message: 'Could not reach the server.' });
  } finally {
    clearTimeout(timer);
  }

  if (response.ok) {
    if (response.status === 204) return undefined as T;
    const json: unknown = await response.json().catch(() => null);
    if (isEnvelope(json) && 'data' in json) return (json as { data: T }).data;
    throw new ApiError({ status: response.status, code: 'unknown_error', message: 'Unexpected response.' });
  }

  const json: unknown = await response.json().catch(() => null);
  const envelope: ErrorEnvelope = isEnvelope(json) ? json : {};
  const retryHeader = Number(response.headers.get('Retry-After'));
  const error = new ApiError({
    status: response.status,
    code: envelope.code ?? (response.status >= 500 ? 'server_error' : 'unknown_error'),
    message: envelope.message ?? 'Request failed.',
    errors: envelope.errors,
    retryAfter: Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : null,
  });

  // A 401 on an authenticated call that carried a token means the session is gone.
  // Public calls (login, register, ...) never sign the user out.
  // Only when that token is still the current one: a late 401 for an old token must not wipe a newer session.
  if (response.status === 401 && auth && sentToken && (await tokenStore.get()) === sentToken) {
    unauthorizedHandler?.();
  }
  throw error;
}
