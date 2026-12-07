import { onlineManager, useMutation } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { authApi } from './api';
import { useAuth } from './AuthProvider';
import { getGoogleIdToken } from './google';
import { pendingPassword } from './pendingPassword';

/** True while the device has a connection (NetInfo feeds TanStack's onlineManager). */
export function useIsOnline(): boolean {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
    () => true,
  );
}

/**
 * Runs an async submit at most once at a time. The ref blocks a second tap in the same frame,
 * before React has re-rendered the disabled button.
 */
export function useSubmitGuard<A extends unknown[]>(fn: (...args: A) => Promise<void>) {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const run = useCallback(
    async (...args: A) => {
      if (busy.current) return;
      busy.current = true;
      setPending(true);
      try {
        await fn(...args);
      } finally {
        busy.current = false;
        setPending(false);
      }
    },
    [fn],
  );
  return { run, pending };
}

/** Seconds left before the action is allowed again. `restart()` begins a new cooldown. */
export function useCooldown(seconds: number, startActive: boolean) {
  const [endsAt, setEndsAt] = useState<number | null>(startActive ? Date.now() + seconds * 1000 : null);
  const [left, setLeft] = useState(startActive ? seconds : 0);

  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) setEndsAt(null);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  const restart = useCallback(() => {
    setLeft(seconds);
    setEndsAt(Date.now() + seconds * 1000);
  }, [seconds]);

  return { left, restart };
}

export function useLogin() {
  const { signIn } = useAuth();
  return useMutation({
    mutationFn: (v: Parameters<typeof authApi.login>[0]) => authApi.login(v),
    onSuccess: signIn,
  });
}

export function useRegister() {
  return useMutation({ mutationFn: (v: Parameters<typeof authApi.register>[0]) => authApi.register(v) });
}

export function useVerifyEmail() {
  const { signIn } = useAuth();
  return useMutation({
    mutationFn: (v: Parameters<typeof authApi.verifyEmail>[0]) => authApi.verifyEmail(v),
    onSuccess: async (auth) => {
      pendingPassword.clear();
      await signIn(auth);
    },
  });
}

export function useResendCode() {
  return useMutation({ mutationFn: (v: Parameters<typeof authApi.resendCode>[0]) => authApi.resendCode(v) });
}

export function useForgotPassword() {
  return useMutation({ mutationFn: (v: Parameters<typeof authApi.forgotPassword>[0]) => authApi.forgotPassword(v) });
}

export function useResetPassword() {
  const { signIn } = useAuth();
  return useMutation({ mutationFn: (v: Parameters<typeof authApi.resetPassword>[0]) => authApi.resetPassword(v), onSuccess: signIn });
}

/** Opens the Google picker, then exchanges the ID token with the API. Cancel resolves without error. */
export function useGoogleSignIn() {
  const { signIn } = useAuth();
  return useMutation({
    mutationFn: async () => {
      const idToken = await getGoogleIdToken();
      return idToken ? authApi.google(idToken) : null;
    },
    onSuccess: async (auth) => {
      if (auth) await signIn(auth);
    },
  });
}

export function useLinkGoogle() {
  const { setUser } = useAuth();
  return useMutation({
    mutationFn: async (password: string | undefined) => {
      const idToken = await getGoogleIdToken();
      if (!idToken) return null;
      return authApi.linkGoogle({ id_token: idToken, ...(password ? { password } : {}) });
    },
    onSuccess: (user) => {
      if (user) setUser(user);
    },
  });
}

export function useUnlinkGoogle() {
  const { setUser } = useAuth();
  return useMutation({ mutationFn: () => authApi.unlinkGoogle(), onSuccess: setUser });
}
