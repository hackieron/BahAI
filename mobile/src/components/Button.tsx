import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { clay, minTouch, useTheme } from '@/theme';

import { AppText } from './AppText';
import { ClayPressable } from './ClayPressable';
import { ClaySurface } from './ClaySurface';

type Props = {
  label: string;
  onPress: () => void;
  /** `primary` is the single terracotta action per view. */
  variant?: 'primary' | 'secondary' | 'text' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
};

/** A thick clay pill; `text` is a plain link. Disabled and loading pieces lie flat and faded. */
export function Button({ label, onPress, variant = 'primary', loading, disabled, accessibilityHint }: Props) {
  const { colors, radius, spacing } = useTheme();
  const inactive = Boolean(disabled || loading);

  const palette = {
    primary: { bg: colors.primary, fg: colors.onPrimary },
    secondary: { bg: colors.claySecondary, fg: colors.onClaySecondary },
    danger: { bg: colors.dangerSoft, fg: colors.onDangerSoft },
    text: { bg: 'transparent', fg: colors.primary },
  }[variant];

  const row = {
    minWidth: minTouch,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
  } as const;

  const content = (
    <>
      {loading ? <ActivityIndicator color={palette.fg} /> : null}
      <AppText variant="callout" weight={700} style={{ color: palette.fg, textAlign: 'center', flexShrink: 1 }}>
        {label}
      </AppText>
    </>
  );

  return (
    <ClayPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: Boolean(loading) }}
      disabled={inactive}
      // Drops any returned promise, so callers can pass async handlers.
      onPress={() => {
        onPress();
      }}
      strength={variant === 'text' ? clay.linkStrength : 1}
      dented={variant !== 'text'}
      style={{ opacity: inactive ? 0.55 : 1 }}
    >
      {(press) =>
        variant === 'text' ? (
          <View style={[row, { minHeight: minTouch + 4, paddingVertical: spacing[1] }]}>{content}</View>
        ) : (
          <ClaySurface
            radius={radius.pill}
            fill={palette.bg}
            tone={variant === 'primary' ? 'primary' : 'surface'}
            flat={inactive}
            press={press}
            face={
              variant === 'primary' && !inactive ? (
                <LinearGradient
                  colors={[colors.primary, colors.primaryDeep]}
                  locations={[0.35, 1]}
                  start={{ x: 0.4, y: 0 }}
                  end={{ x: 0.6, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
              ) : null
            }
            style={[row, { minHeight: clay.buttonHeight, paddingVertical: spacing[3] }]}
          >
            {content}
          </ClaySurface>
        )
      }
    </ClayPressable>
  );
}
