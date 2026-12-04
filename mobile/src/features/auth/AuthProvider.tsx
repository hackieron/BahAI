import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { setUnauthorizedHandler } from '@/api/client';
import type { AuthToken, User } from '@/api/types';
import { tokenStore } from '@/lib/secure-store';

import { authApi } from './api';
import { googleSignOut } from './google';
import { pendingPassword } from './pendingPassword';

export const ME_KEY = ['auth', 'me'] as const;

export type AuthStatus =
  /** Reading the stored token or the first `me` request. */
  | 'loading'
  | 'signedOut'
  /** Token present, email not verified yet. */
  | 'unverified'
  | 'verified'
  /** Token present but `me` failed for a reason other than 401 (offline, 5xx). */
  | 'error';

type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  /** Stores the token and user from login, verify, reset and Google sign-in. */
  signIn: (auth: AuthToken) => Promise<void>;
  /** Best-effort server logout, then wipes token, query cache and Google session. */
  signOut: () => Promise<void>;
  /** Retry the `me` request after an error. */
  retry: () => void;
  setUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(null);
  const [tokenLoaded, setTokenLoaded] = useState(false);
  const clearing = useRef(false);

  useEffect(() => {
    let alive = true;
    tokenStore
      .get()
      .then((stored) => {
        if (alive) setToken(stored);
      })
      .catch(() => {
        // A broken keystore means signed out; never log the error (it could carry values).
      })
      .finally(() => {
        if (alive) setTokenLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const me = useQuery({
    queryKey: ME_KEY,
    queryFn: () => authApi.me(),
    enabled: tokenLoaded && token !== null,
  });

  const wipe = useCallback(async () => {
    if (clearing.current) return;
    clearing.current = true;
    pendingPassword.clear();
    try {
      await tokenStore.clear();
      // Disable the `me` query first; clearing the cache while it is enabled would refetch it.
      setToken(null);
      queryClient.clear();
      await googleSignOut();
    } finally {
      clearing.current = false;
    }
  }, [queryClient]);

  const signIn = useCallback(
    async ({ token: next, user }: AuthToken) => {
      await tokenStore.set(next);
      queryClient.setQueryData(ME_KEY, user);
      setToken(next);
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Best effort: the device is signed out either way.
    }
    await wipe();
  }, [wipe]);

  // A 401 on an authenticated call clears the session and sends the app back to Welcome.
  useEffect(() => {
    setUnauthorizedHandler(() => void wipe());
    return () => setUnauthorizedHandler(null);
  }, [wipe]);

  const setUser = useCallback((user: User) => queryClient.setQueryData(ME_KEY, user), [queryClient]);
  const retry = useCallback(() => void me.refetch(), [me]);

  const user = token ? (me.data ?? null) : null;
  let status: AuthStatus;
  if (!tokenLoaded) status = 'loading';
  else if (!token) status = 'signedOut';
  else if (user) status = user.email_verified ? 'verified' : 'unverified';
  else if (me.isError) status = 'error';
  else status = 'loading';

  const value = useMemo(
    () => ({ status, user, signIn, signOut, retry, setUser }),
    [status, user, signIn, signOut, retry, setUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
