import { useRouter } from 'expo-router';
import React, { useState } from 'react';

import { Button } from '@/components/Button';
import { FormMessage } from '@/components/FormMessage';
import { Door } from '@/scene/objects/Door';

import { AuthScreen, Column, OfflineNotice } from '../components';
import { useGoogleSignIn, useIsOnline, useSubmitGuard } from '../hooks';
import { isGoogleAvailable } from '../google';
import { describeError } from '../messages';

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
      setError(
        e instanceof Error && e.name !== 'ApiError'
          ? "Google sign-in didn't work. Please try again."
          : describeError(e),
      );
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
