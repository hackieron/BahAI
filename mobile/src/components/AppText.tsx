import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/theme';

export type TextVariant = 'hero' | 'title1' | 'title2' | 'title3' | 'callout' | 'body' | 'footnote' | 'caption';

type Props = TextProps & {
  variant?: TextVariant;
  muted?: boolean;
  /** Use Fredoka (titles, numbers). Defaults to true for title/hero variants. */
  display?: boolean;
  weight?: 500 | 600 | 700 | 800;
};

const DISPLAY_VARIANTS: TextVariant[] = ['hero', 'title1', 'title2', 'title3'];

export function AppText({ variant = 'body', muted, display, weight, style, ...rest }: Props) {
  const { colors, fonts, fontScale } = useTheme();
  const useDisplay = display ?? DISPLAY_VARIANTS.includes(variant);
  const family = useDisplay
    ? fonts.display[weight === 600 ? 600 : 700]
    : fonts.text[weight ?? (variant === 'caption' || variant === 'footnote' ? 600 : 500)];
  const base: TextStyle = {
    color: muted ? colors.inkMuted : colors.ink,
    fontFamily: family,
    fontSize: fontScale[variant],
  };
  return <Text {...rest} style={[base, style]} />;
}
