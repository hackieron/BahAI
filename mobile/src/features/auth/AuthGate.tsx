import React from 'react';
import { View } from 'react-native';

import { ScreenState } from '@/components/ScreenState';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme';

import { useAuth } from './AuthProvider';
import { useIsOnline } from './hooks';

/**
 * Shown instead of the navigator while we cannot yet tell who is signed in:
 * reading the token / first `me` request (loading), or `me` failed with a non-401 error (error/offline).
 * Returns null when the navigator should render.
 */
export function AuthGate() {
  const { status, retry, signOut } = useAuth();
  const online = useIsOnline();
  const { colors, spacing } = useTheme();

  if (status !== 'loading' && status !== 'error') return null;
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas, justifyContent: 'center', padding: spacing[4], gap: spacing[3] }}>
      {status === 'loading' ? (
        <ScreenState state="loading" />
      ) : (
        <>
          <ScreenState
            state="error"
            message={online ? "We couldn't load your account. Please try again." : "You're offline. Connect to the internet to continue."}
            onRetry={retry}
          />
          <Button label="Sign out" variant="text" onPress={() => void signOut()} />
        </>
      )}
    </View>
  );
}
