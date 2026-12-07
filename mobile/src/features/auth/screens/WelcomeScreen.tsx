import { useRouter } from 'expo-router';
import React, { useState } from 'react';

import { Button } from '@/components/Button';
import { FormMessage } from '@/components/FormMessage';
import { Door } from '@/scene/objects/Door';

import { AuthScreen, Column, OfflineNotice } from '../components';
import { useGoogleSignIn, useIsOnline, useSubmitGuard } from '../hooks';
import { isGoogleAvailable } from '../google';
import { describeError } from '../messages';

/**
 * Development builds only: Google's own error code and message, to diagnose setup problems
 * (e.g. DEVELOPER_ERROR = package/SHA-1/client mismatch). Contains no tokens. Empty in release builds.
 */
function devDetail(e: unknown): string {
  if (!__DEV__) return '';
  const { code, message } = (e ?? {}) as { code?: unknown; message?: unknown };
  const detail = `[code ${String(code ?? 'none')}] ${String(message ?? '')}`.trim();
  console.warn(`Google sign-in failed: ${detail}`);
  return `\n${detail}`;
}

export function WelcomeScreen() {
  const router = useRouter();
  const online = useIsOnline();
  const google = useGoogleSignIn();
  const [error, setError] = useState<string | null>(null);

  const guard = useSubmitGuard(async () => {
    setError(null);
    try {
      await google.mutateAsync();
    } catch (e) {
      const native = e instanceof Error && e.name !== 'ApiError';
      setError(native ? "Google sign-in didn't work. Please try again." + devDetail(e) : describeError(e));
    }
  });

  return (
    <AuthScreen
      eyebrow="Your home, together"
      title="Welcome"
      sceneObjects={
        <Door pairedControl="Sign in button" onPress={() => router.push('/sign-in')} />
      }
    >
      <OfflineNotice online={online} />
      <FormMessage banner message={error} />
      <Column>
        <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        <Button label="Create account" variant="secondary" onPress={() => router.push('/register')} />
        {isGoogleAvailable() ? (
          <Button
            label="Continue with Google"
            variant="secondary"
            loading={guard.pending}
            disabled={!online}
            onPress={() => void guard.run()}
          />
        ) : null}
      </Column>
    </AuthScreen>
  );
}
