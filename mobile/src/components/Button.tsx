import * as Haptics from 'expo-haptics';
import React from 'react';
import { ActivityIndicator, Pressable } from 'react-native';

import { minTouch, useTheme } from '@/theme';

import { AppText } from './AppText';

type Props = {
  label: string;
  onPress: () => void;
  /** `primary` is the single terracotta action per view. */
  variant?: 'primary' | 'secondary' | 'text' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
};

export function Button({ label, onPress, variant = 'primary', loading, disabled, accessibilityHint }: Props) {
  const { colors, radius, spacing } = useTheme();
  const inactive = Boolean(disabled || loading);

  const palette = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: 'transparent' },
    secondary: { bg: colors.surface, fg: colors.primary, border: colors.primary },
    danger: { bg: colors.surface, fg: colors.danger, border: colors.danger },
    text: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: Boolean(loading) }}
      disabled={inactive}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: minTouch + 4,
        minWidth: minTouch,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: spacing[2],
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[2],
        borderRadius: radius.pill,
        borderWidth: variant === 'secondary' || variant === 'danger' ? 1.5 : 0,
        borderColor: palette.border,
        backgroundColor: palette.bg,
        opacity: inactive ? 0.55 : pressed ? 0.85 : 1,
      })}
    >
      {loading ? <ActivityIndicator color={palette.fg} /> : null}
      <AppText variant="callout" weight={700} style={{ color: palette.fg, textAlign: 'center' }}>
        {label}
      </AppText>
    </Pressable>
  );
}
