import React from 'react';
import { View } from 'react-native';

import { minTouch, shadowStyle, useTheme } from '@/theme';

import { AppText } from './AppText';
import { ClayPressable } from './ClayPressable';

export type ScreenStateKind = 'ready' | 'loading' | 'empty' | 'error' | 'offline';

type Props = {
  state: ScreenStateKind;
  /** Rendered when `ready` or `offline` (cached data). */
  children?: React.ReactNode;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  onRetry?: () => void;
};

/**
 * Phase 0 stub of the shared four-state wrapper (loading, empty, error with retry, offline).
 * Visuals follow bahai-design "content states"; mascot and shimmer arrive with real screens.
 */
export function ScreenState({ state, children, message, actionLabel, onAction, onRetry }: Props) {
  const { colors, radius, spacing, shadow } = useTheme();

  if (state === 'ready') return <>{children}</>;

  if (state === 'offline') {
    return (
      <View style={{ gap: spacing[2] }}>
        <View
          accessible
          accessibilityRole="alert"
          style={{
            backgroundColor: colors.surfaceSunk,
            borderRadius: radius.pill,
            paddingHorizontal: spacing[3],
            paddingVertical: spacing[1],
          }}
        >
          <AppText variant="footnote" muted>
            You're offline. Showing saved data.
          </AppText>
        </View>
        {children}
      </View>
    );
  }

  if (state === 'loading') {
    return (
      <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading" style={{ gap: spacing[2] }}>
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            style={{ height: 56, borderRadius: radius.card, backgroundColor: colors.surfaceSunk }}
          />
        ))}
      </View>
    );
  }

  const isError = state === 'error';
  return (
    <View
      style={[
        shadowStyle(shadow.card),
        {
          backgroundColor: colors.surface,
          borderRadius: radius.card,
          padding: spacing[4],
          gap: spacing[2],
        },
      ]}
    >
      <AppText variant="callout" weight={700} style={isError ? { color: colors.danger } : undefined}>
        {message ?? (isError ? 'Something went wrong.' : 'Nothing here yet.')}
      </AppText>
      {(isError ? onRetry : onAction) ? (
        <ClayPressable
          accessibilityRole="button"
          accessibilityLabel={isError ? 'Retry' : actionLabel}
          onPress={isError ? onRetry : onAction}
          style={{ minHeight: minTouch, minWidth: minTouch, alignSelf: 'flex-start' }}
          contentStyle={{
            justifyContent: 'center',
            paddingHorizontal: spacing[4],
            borderRadius: radius.pill,
            backgroundColor: colors.primary,
          }}
        >
          <AppText variant="callout" weight={700} style={{ color: colors.onPrimary }}>
            {isError ? 'Retry' : actionLabel}
          </AppText>
        </ClayPressable>
      ) : null}
    </View>
  );
}
