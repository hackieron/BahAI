import { ApiError, apiRequest, setUnauthorizedHandler } from '@/api/client';
import { tokenStore } from '@/lib/secure-store';

import { secureStoreMock, secureValues } from '../../test/secure-store-mock';

jest.mock('expo-secure-store', () => jest.requireActual('../../test/secure-store-mock').secureStoreMock);

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers }));

describe('apiRequest', () => {
  const fetchMock = jest.fn();
  const onUnauthorized = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    secureValues.clear();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    process.env.EXPO_PUBLIC_API_URL = 'http://api.test/api/v1';
    setUnauthorizedHandler(onUnauthorized);
  });

  it('sends the bearer token and unwraps data', async () => {
    await tokenStore.set('tok-1');
    fetchMock.mockReturnValueOnce(json(200, { data: { id: 'u1' } }));
    await expect(apiRequest('/auth/me')).resolves.toEqual({ id: 'u1' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/v1/auth/me');
    expect(init.headers.Authorization).toBe('Bearer tok-1');
  });

  it('does not send a token on public calls', async () => {
    await tokenStore.set('tok-1');
    fetchMock.mockReturnValueOnce(json(202, { data: { status: 'accepted' } }));
    await apiRequest('/auth/register', { method: 'POST', auth: false, body: { a: 1 } });
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
    expect(fetchMock.mock.calls[0][1].body).toBe('{"a":1}');
  });

  it('parses the error envelope', async () => {
    fetchMock.mockReturnValueOnce(
      json(422, { message: 'Invalid', code: 'validation_failed', errors: { email: ['bad'] } }),
    );
    const error = await apiRequest('/x', { auth: false }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 422, code: 'validation_failed', errors: { email: ['bad'] } });
  });

  it('reads Retry-After on 429', async () => {
    fetchMock.mockReturnValueOnce(json(429, { code: 'too_many_requests', message: 'slow' }, { 'Retry-After': '30' }));
    const error = (await apiRequest('/x', { auth: false }).catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(429);
    expect(error.retryAfter).toBe(30);
  });

  it('a 401 on an authenticated call triggers the unauthorized handler', async () => {
    await tokenStore.set('tok-1');
    fetchMock.mockReturnValueOnce(json(401, { code: 'unauthenticated', message: 'no' }));
    await expect(apiRequest('/auth/me')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('a 422 invalid_credentials on login is an error, not a sign-out', async () => {
    await tokenStore.set('tok-1');
    fetchMock.mockReturnValueOnce(json(422, { code: 'invalid_credentials', message: 'no' }));
    await expect(apiRequest('/auth/login', { method: 'POST', auth: false, body: {} })).rejects.toMatchObject({
      status: 422,
      code: 'invalid_credentials',
    });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('a 401 on a public call does not sign out', async () => {
    fetchMock.mockReturnValueOnce(json(401, { code: 'unauthenticated', message: 'no' }));
    await expect(apiRequest('/x', { auth: false })).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('maps a failed fetch to a network error', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    const error = (await apiRequest('/x', { auth: false }).catch((e: unknown) => e)) as ApiError;
    expect(error.isNetwork).toBe(true);
  });

  it('handles 204 and non-JSON 5xx bodies', async () => {
    fetchMock.mockReturnValueOnce(Promise.resolve(new Response(null, { status: 204 })));
    await expect(apiRequest('/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
    fetchMock.mockReturnValueOnce(Promise.resolve(new Response('<html>', { status: 502 })));
    await expect(apiRequest('/x', { auth: false })).rejects.toMatchObject({ status: 502, code: 'server_error' });
  });

  it('never writes tokens to the console', async () => {
    const spies = (['log', 'warn', 'error', 'info', 'debug'] as const).map((m) => jest.spyOn(console, m));
    await tokenStore.set('tok-secret');
    fetchMock.mockReturnValueOnce(json(401, { code: 'unauthenticated', message: 'no' }));
    await apiRequest('/auth/me').catch(() => undefined);
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    spies.forEach((s) => s.mockRestore());
    expect(secureStoreMock.setItemAsync).toHaveBeenCalled();
  });
});
