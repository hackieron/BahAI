import { fireEvent, screen } from '@testing-library/react-native';
import React from 'react';
import { Pressable, Text } from 'react-native';
import { pendingPassword } from '@/features/auth/pendingPassword';

import { ME_KEY, useAuth } from '@/features/auth/AuthProvider';
import { authApi } from '@/features/auth/api';
import { googleSignOut } from '@/features/auth/google';
import { tokenStore } from '@/lib/secure-store';

import { renderWithAuth, makeUser } from '../../test/auth-utils';
import { secureValues } from '../../test/secure-store-mock';

jest.mock('expo-secure-store', () => jest.requireActual('../../test/secure-store-mock').secureStoreMock);
jest.mock('@/features/auth/google', () => ({
  isGoogleAvailable: jest.fn(() => false),
  getGoogleIdToken: jest.fn(),
  googleSignOut: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/auth/api', () => ({
  authApi: { me: jest.fn(), logout: jest.fn() },
}));

const api = authApi as jest.Mocked<typeof authApi>;

function Controls() {
  const { signIn, signOut } = useAuth();
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => void signIn({ token: 'new-token', user: makeUser({ email_verified: false }) })}
      >
        <Text>do-sign-in</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => void signOut()}>
        <Text>do-sign-out</Text>
      </Pressable>
    </>
  );
}

describe('AuthProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    secureValues.clear();
    api.logout.mockResolvedValue(undefined);
  });

  it('is signed out without a stored token', async () => {
    await renderWithAuth(<Controls />);
    expect(await screen.findByText('status:signedOut')).toBeTruthy();
    expect(api.me).not.toHaveBeenCalled();
  });

  it('signIn stores the token and routes unverified users to verify', async () => {
    await renderWithAuth(<Controls />);
    await screen.findByText('status:signedOut');
    await fireEvent.press(screen.getByRole('button', { name: 'do-sign-in' }));
    expect(await screen.findByText('status:unverified')).toBeTruthy();
    await expect(tokenStore.get()).resolves.toBe('new-token');
  });

  it('a stored token plus a verified me is verified', async () => {
    secureValues.set('bahai.auth.token', 'stored');
    api.me.mockResolvedValue(makeUser());
    await renderWithAuth(<Controls />);
    expect(await screen.findByText('status:verified')).toBeTruthy();
  });

  it('signOut revokes, wipes SecureStore, the query cache and the Google session', async () => {
    secureValues.set('bahai.auth.token', 'stored');
    api.me.mockResolvedValue(makeUser());
    const { client } = await renderWithAuth(<Controls />);
    await screen.findByText('status:verified');
    expect(client.getQueryData(ME_KEY)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'do-sign-out' }));
    expect(await screen.findByText('status:signedOut')).toBeTruthy();
    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(secureValues.size).toBe(0);
    expect(client.getQueryData(ME_KEY)).toBeUndefined();
    expect(googleSignOut).toHaveBeenCalled();
  });

  it('signOut clears a password held for verify', async () => {
    secureValues.set('bahai.auth.token', 'stored');
    api.me.mockResolvedValue(makeUser());
    pendingPassword.set('ada@example.com', 'secret123');
    await renderWithAuth(<Controls />);
    await screen.findByText('status:verified');
    await fireEvent.press(screen.getByRole('button', { name: 'do-sign-out' }));
    expect(await screen.findByText('status:signedOut')).toBeTruthy();
    expect(pendingPassword.get('ada@example.com')).toBeNull();
  });

  it('signOut still signs out locally when the server call fails', async () => {
    secureValues.set('bahai.auth.token', 'stored');
    api.me.mockResolvedValue(makeUser());
    api.logout.mockRejectedValue(new Error('offline'));
    await renderWithAuth(<Controls />);
    await screen.findByText('status:verified');
    await fireEvent.press(screen.getByRole('button', { name: 'do-sign-out' }));
    expect(await screen.findByText('status:signedOut')).toBeTruthy();
    expect(secureValues.size).toBe(0);
  });

});
