import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { minTouch, useTheme } from '@/theme';

import { AppText } from './AppText';
import { ClayPressable } from './ClayPressable';
import { ClaySurface } from './ClaySurface';
import { tabBarMetrics as m, useTabBarOffset } from './tabBarMetrics';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type TabMeta = { label: string; icon: IconName; iconActive: IconName };

const TAB_META: Record<string, TabMeta> = {
  index: { label: 'Home', icon: 'home-outline', iconActive: 'home' },
  chores: { label: 'Chores', icon: 'checkmark-circle-outline', iconActive: 'checkmark-circle' },
  bills: { label: 'Bills', icon: 'receipt-outline', iconActive: 'receipt' },
  groceries: { label: 'Groceries', icon: 'cart-outline', iconActive: 'cart' },
};

const MAX_WIDTH = 560;

/** Cream clay tab bar: Home, Chores, [raised FAB], Bills, Groceries. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, radius, spacing } = useTheme();
  const bottom = useTabBarOffset();

  const items = state.routes.map((route, index) => ({ route, index }));
  const half = Math.ceil(items.length / 2);

  const renderTab = ({ route, index }: (typeof items)[number]) => {
    const meta = TAB_META[route.name];
    if (!meta) return null;
    const focused = state.index === index;

    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    };

    return <Tab key={route.key} meta={meta} focused={focused} onPress={onPress} />;
  };

  return (
    <View
      style={{
        position: 'absolute',
        left: spacing[1],
        right: spacing[1],
        bottom,
        alignItems: 'center',
        pointerEvents: 'box-none',
      }}
    >
      {/* The top padding keeps the raised FAB inside its parent, so Android can touch all of it. */}
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, paddingTop: m.fabRise, pointerEvents: 'box-none' }}>
        <ClaySurface
          accessibilityRole="tablist"
          radius={radius.sheet}
          fill={colors.surface}
          style={{ flexDirection: 'row', paddingVertical: m.barPadding, paddingHorizontal: spacing[0] }}
        >
          <View style={styles.half}>{items.slice(0, half).map(renderTab)}</View>
          <View style={{ width: m.fab + spacing[1] }} />
          <View style={styles.half}>{items.slice(half).map(renderTab)}</View>
        </ClaySurface>
        <View style={styles.fabSlot}>
          <AddFab />
        </View>
      </View>
    </View>
  );
}

/**
 * One tab. The active tab sits on a raised clay pill with a filled icon and heavier label,
 * so it does not depend on colour. Switching tabs itself is not animated.
 */
function Tab({ meta, focused, onPress }: { meta: TabMeta; focused: boolean; onPress: () => void }) {
  const { colors, radius } = useTheme();
  const color = focused ? colors.primary : colors.inkMuted;

  return (
    <ClayPressable
      accessibilityRole="tab"
      accessibilityLabel={meta.label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      dented={focused}
      style={styles.tab}
      contentStyle={styles.tabContent}
    >
      {(press) => (
        <>
          <TabIndicator focused={focused} press={press} radius={radius.pill} fill={colors.primarySoft}>
            <Ionicons name={focused ? meta.iconActive : meta.icon} size={22} color={color} />
          </TabIndicator>
          <AppText
            variant="caption"
            weight={focused ? 800 : 600}
            maxFontSizeMultiplier={m.maxFontMultiplier}
            numberOfLines={1}
            style={{ color, lineHeight: m.labelLineHeight }}
          >
            {meta.label}
          </AppText>
        </>
      )}
    </ClayPressable>
  );
}

type IndicatorProps = {
  focused: boolean;
  press: SharedValue<number>;
  radius: number;
  fill: string;
  children: React.ReactNode;
};

/** Raised clay pill behind the active icon; inactive tabs keep the same footprint. */
function TabIndicator({ focused, children, ...clay }: IndicatorProps) {
  if (!focused) return <View style={styles.indicator}>{children}</View>;
  return (
    <ClaySurface {...clay} light={0.6} style={styles.indicator}>
      {children}
    </ClaySurface>
  );
}

/** Placeholder until the add flow exists: washed-out clay, announced as disabled. */
function AddFab() {
  const { colors } = useTheme();
  const size = { width: m.fab, height: m.fab, borderRadius: m.fab / 2 };

  return (
    <ClayPressable
      accessibilityRole="button"
      accessibilityLabel="Add new"
      accessibilityHint="Not available yet"
      accessibilityState={{ disabled: true }}
      disabled
      style={size}
    >
      <ClaySurface
        radius={size.borderRadius}
        fill={colors.primary}
        light={0.3}
        style={[size, styles.center]}
        face={
          <>
            <LinearGradient
              colors={[colors.primary, colors.primaryDeep]}
              start={{ x: 0.2, y: 0 }}
              end={{ x: 0.8, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            {/* Opaque wash instead of a see-through button, so the bar never shows through. */}
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surface, opacity: 0.18 }]} />
          </>
        }
      >
        <Ionicons name="add" size={34} color={colors.onPrimary} />
      </ClaySurface>
    </ClayPressable>
  );
}

const styles = StyleSheet.create({
  half: { flex: 1, flexDirection: 'row' },
  // `auto` basis lets a long label ("Groceries") take space from a short neighbour at large text.
  tab: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: minTouch, alignItems: 'center' },
  tabContent: { alignItems: 'center', paddingVertical: m.tabPadding },
  indicator: { width: m.indicatorWidth, height: m.indicatorHeight, alignItems: 'center', justifyContent: 'center' },
  fabSlot: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', pointerEvents: 'box-none' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
