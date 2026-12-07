import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/theme';

/** Sizes shared by the floating tab bar and the screens that must scroll clear of it. */
export const tabBarMetrics = {
  fab: 64,
  /** How far the FAB stands above the bar. */
  fabRise: spacing[4],
  indicatorWidth: 52,
  indicatorHeight: 32,
  labelLineHeight: 16,
  maxFontMultiplier: 1.3,
  barPadding: spacing[1],
  tabPadding: spacing[0],
} as const;

/** Gap between the screen edge and the bar. */
export function useTabBarOffset(): number {
  return Math.max(useSafeAreaInsets().bottom, spacing[1]);
}

/** Bottom padding that keeps the last row of a screen above the bar and its FAB. */
export function useTabBarClearance(): number {
  const offset = useTabBarOffset();
  const { fontScale } = useWindowDimensions();
  const m = tabBarMetrics;
  const label = m.labelLineHeight * Math.min(fontScale, m.maxFontMultiplier);
  const bar = 2 * (m.barPadding + m.tabPadding) + m.indicatorHeight + label;
  return Math.ceil(offset + bar + m.fabRise + spacing[3]);
}
