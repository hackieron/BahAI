import React, { useEffect } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

type Props = {
  message: string | null | undefined;
  tone?: 'error' | 'info';
  /** Render inline under a field (small) or as a banner (card). */
  banner?: boolean;
  /** DOM id on web so inputs can point at it with aria-describedby. */
  nativeID?: string;
};

/** An error or notice that screen readers announce when it appears. Renders nothing when empty. */
export function FormMessage({ message, tone = 'error', banner, nativeID }: Props) {
  const { colors, radius, spacing } = useTheme();

  useEffect(() => {
    // Android announces through accessibilityLiveRegion; iOS needs the explicit announcement.
    if (message && Platform.OS !== 'android') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  if (!message) return null;
  const isError = tone === 'error';
  const text = (
    <AppText
      variant={banner ? 'callout' : 'footnote'}
      weight={700}
      style={{ color: isError ? colors.danger : colors.ink }}
    >
      {message}
    </AppText>
  );
  if (!banner) {
    return (
      <View
        nativeID={nativeID}
        accessible
        accessibilityRole={isError ? 'alert' : undefined}
        accessibilityLiveRegion="polite"
      >
        {text}
      </View>
    );
  }
  return (
    <View
      accessible
      accessibilityRole={isError ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: isError ? colors.dangerSoft : colors.surfaceSunk,
        borderRadius: radius.control,
        padding: spacing[3],
      }}
    >
      {text}
    </View>
  );
}
