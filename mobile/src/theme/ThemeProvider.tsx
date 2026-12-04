import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme, type ViewStyle } from 'react-native';

import {
  dayColors,
  fontFamilies,
  fontScale,
  motion,
  nightColors,
  radius,
  shadow,
  spacing,
  type ColorTokens,
  type ShadowToken,
} from './tokens';

export type ThemeMode = 'day' | 'night';

export type Theme = {
  mode: ThemeMode;
  isNight: boolean;
  colors: ColorTokens;
  spacing: typeof spacing;
  radius: typeof radius;
  fonts: typeof fontFamilies;
  fontScale: typeof fontScale;
  shadow: typeof shadow;
  motion: typeof motion;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
};

const ThemeContext = createContext<Theme | null>(null);

export function getColors(mode: ThemeMode): ColorTokens {
  return mode === 'night' ? nightColors : dayColors;
}

/** React Native shadow style from a shadow token. */
export function shadowStyle(token: ShadowToken): ViewStyle {
  return {
    shadowColor: token.color,
    shadowOpacity: token.opacity,
    shadowRadius: token.radius,
    shadowOffset: { width: 0, height: token.y },
    elevation: Math.round(token.radius / 2),
  };
}

type Props = { initialMode?: ThemeMode; children: React.ReactNode };

/**
 * Initial mode follows the system scheme (dark -> night, otherwise day) unless `initialMode`
 * is given. After that the lamp / switch own the mode; later system changes do not override it.
 */
export function ThemeProvider({ initialMode, children }: Props) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(
    initialMode ?? (system === 'dark' ? 'night' : 'day'),
  );
  const setMode = useCallback((next: ThemeMode) => setModeState(next), []);
  const toggleMode = useCallback(() => setModeState((m) => (m === 'day' ? 'night' : 'day')), []);

  const value = useMemo<Theme>(
    () => ({
      mode,
      isNight: mode === 'night',
      colors: getColors(mode),
      spacing,
      radius,
      fonts: fontFamilies,
      fontScale,
      shadow,
      motion,
      setMode,
      toggleMode,
    }),
    [mode, setMode, toggleMode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
