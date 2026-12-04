import { ApiError, apiRequest, setUnauthorizedHandler } from '@/api/client';
import { describeError } from '@/features/auth/messages';
import { tokenStore } from '@/lib/secure-store';

import { secureValues } from '../../test/secure-store-mock';

jest.mock('expo-secure-store', () => jest.requireActual('../../test/secure-store-mock').secureStoreMock);

// Tester additions (phase 1): client edge cases around 401 races, bad bodies, timeouts and messages.
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers }));

describe('apiRequest edge cases', () => {
  const fetchMock = jest.fn();
  const onUnauthorized = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    secureValues.clear();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    process.env.EXPO_PUBLIC_API_URL = 'http://api.test/api/v1';
    setUnauthorizedHandler(onUnauthorized);
  });

  it('a 429 without Retry-After leaves retryAfter null', async () => {
    fetchMock.mockReturnValueOnce(json(429, { code: 'too_many_requests', message: 'slow' }));
    const error = (await apiRequest('/x', { auth: false }).catch((e: unknown) => e)) as ApiError;
    expect(error.retryAfter).toBeNull();
  });

  it('survives an HTML error page from a proxy (502) as a server_error', async () => {
    fetchMock.mockReturnValueOnce(Promise.resolve(new Response('<html>Bad gateway</html>', { status: 502 })));
    const error = (await apiRequest('/x', { auth: false }).catch((e: unknown) => e)) as ApiError;
    expect(error).toMatchObject({ status: 502, code: 'server_error' });
    expect(describeError(error)).not.toMatch(/html|gateway/i);
  });

  it('survives a 401 with a non-JSON body and still signs out', async () => {
    await tokenStore.set('tok-1');
    fetchMock.mockReturnValueOnce(Promise.resolve(new Response('nope', { status: 401 })));
    await expect(apiRequest('/auth/me')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('a 2xx without the data envelope is an error, not undefined data', async () => {
    fetchMock.mockReturnValueOnce(json(200, { token: 'x' }));
    await expect(apiRequest('/x', { auth: false })).rejects.toMatchObject({ code: 'unknown_error' });
  });

  it('a 403 email_unverified does not sign the user out', async () => {
    await tokenStore.set('tok-1');
    fetchMock.mockReturnValueOnce(json(403, { code: 'email_unverified', message: 'x' }));
    await expect(apiRequest('/x')).rejects.toMatchObject({ status: 403, code: 'email_unverified' });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('aborts a hanging request and reports it as a network error', async () => {
    jest.useFakeTimers();
    try {
      fetchMock.mockImplementationOnce(
        (_url: string, init: { signal: AbortSignal }) =>
          new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')))),
      );
      const pending = apiRequest('/x', { auth: false }).catch((e: unknown) => e);
      await jest.advanceTimersByTimeAsync(30_000);
      expect(await pending).toMatchObject({ code: 'network_error', status: 0 });
    } finally {
      jest.useRealTimers();
    }
  });

  it('a 401 for an old token must not sign out a newer session', async () => {
    await tokenStore.set('old-token');
    let resolveFetch!: (r: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolveFetch = r)));
    const pending = apiRequest('/auth/me').catch((e: unknown) => e);
    await Promise.resolve();
    await tokenStore.set('new-token'); // user signed in again while the old request was in flight
    resolveFetch(new Response(JSON.stringify({ code: 'unauthenticated', message: 'x' }), { status: 401 }));
    await pending;
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
});

describe('describeError', () => {
  it('never shows server messages or stack traces to the user', () => {
    const error = new ApiError({ status: 500, code: 'server_error', message: 'SQLSTATE[23505]: vendor/laravel/x.php:12' });
    expect(describeError(error)).not.toMatch(/SQLSTATE|vendor/);
  });

  it('does not echo an unknown 4xx server message', () => {
    const error = new ApiError({ status: 418, code: 'teapot', message: '<script>alert(1)</script>' });
    expect(describeError(error)).not.toContain('<script>');
  });
});
