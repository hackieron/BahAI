import { screen, waitFor } from '@testing-library/react-native';
import React from 'react';

import { ME_KEY } from '@/features/auth/AuthProvider';

import { createClient, renderWithAuth } from '../../test/auth-utils';
import { secureValues } from '../../test/secure-store-mock';

jest.mock('expo-secure-store', () => jest.requireActual('../../test/secure-store-mock').secureStoreMock);
jest.mock('@/features/auth/google', () => ({
  isGoogleAvailable: jest.fn(() => false),
  getGoogleIdToken: jest.fn(),
  googleSignOut: jest.fn(() => Promise.resolve()),
}));

describe('401 on an authenticated call', () => {
  it('clears the token and query cache and returns to the signed-out (Welcome) branch', async () => {
    secureValues.set('bahai.auth.token', 'expired-token');
    process.env.EXPO_PUBLIC_API_URL = 'http://api.test/api/v1';
    globalThis.fetch = jest.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ message: 'Unauthenticated.', code: 'unauthenticated' }), { status: 401 }),
      ),
    ) as unknown as typeof fetch;

    const client = createClient();
    client.setQueryData(['households'], [{ id: 'h1' }]);
    await renderWithAuth(null, client);

    expect(await screen.findByText('status:signedOut')).toBeTruthy();
    expect(secureValues.size).toBe(0);
    expect(client.getQueryData(ME_KEY)).toBeUndefined();
    await waitFor(() => expect(client.getQueryData(['households'])).toBeUndefined());
    const calls = (globalThis.fetch as jest.Mock).mock.calls;
    expect(calls[0][1].headers.Authorization).toBe('Bearer expired-token');
  });
});
