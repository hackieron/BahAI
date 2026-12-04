import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { minTouch, shadowStyle, useTheme } from '@/theme';

import { AppText } from './AppText';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_META: Record<string, { label: string; icon: IconName; iconActive: IconName }> = {
  index: { label: 'Home', icon: 'home-outline', iconActive: 'home' },
  chores: { label: 'Chores', icon: 'checkmark-circle-outline', iconActive: 'checkmark-circle' },
  bills: { label: 'Bills', icon: 'receipt-outline', iconActive: 'receipt' },
  groceries: { label: 'Groceries', icon: 'cart-outline', iconActive: 'cart' },
};

const FAB_SIZE = 60;
const MAX_FONT_MULTIPLIER = 1.3;

/** Cream glass tab bar: Home, Chores, [raised FAB], Bills, Groceries. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors, radius, spacing, shadow, isNight } = useTheme();
  const insets = useSafeAreaInsets();

  const items = state.routes.map((route, index) => ({ route, index }));
  const half = Math.ceil(items.length / 2);

  const renderTab = ({ route, index }: { route: (typeof items)[number]['route']; index: number }) => {
    const meta = TAB_META[route.name];
    if (!meta) return null;
    const focused = state.index === index;
    const color = focused ? colors.primary : colors.inkMuted;

    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={meta.label}
        accessibilityState={{ selected: focused }}
        onPress={onPress}
        style={{
          flex: 1,
          minHeight: minTouch + spacing[3],
          minWidth: minTouch,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: spacing[1],
        }}
      >
        <Ionicons name={focused ? meta.iconActive : meta.icon} size={24} color={color} />
        <AppText
          variant="caption"
          weight={focused ? 800 : 600}
          maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
          numberOfLines={1}
          style={{ color }}
        >
          {meta.label}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View
      style={{ position: 'absolute', left: spacing[3], right: spacing[3], bottom: Math.max(insets.bottom, spacing[2]) }}
    >
      <View
        accessibilityRole="tablist"
        style={[
          shadowStyle(shadow.raised),
          {
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: radius.sheet,
            overflow: 'hidden',
            backgroundColor: colors.surfaceGlass,
          },
        ]}
      >
        <BlurView
          intensity={30}
          tint={isNight ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        {items.slice(0, half).map(renderTab)}
        <View style={{ width: FAB_SIZE + spacing[2] }} />
        {items.slice(half).map(renderTab)}
      </View>
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, right: 0, top: -spacing[4], alignItems: 'center' }}
      >
        <AddFab />
      </View>
    </View>
  );
}

/** Placeholder until the add flow exists: dimmed and announced as disabled. */
function AddFab() {
  const { colors, shadow } = useTheme();

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add new"
        accessibilityHint="Not available yet"
        accessibilityState={{ disabled: true }}
        disabled
        style={[
          shadowStyle(shadow.raised),
          { opacity: 0.6 },
          { width: FAB_SIZE, height: FAB_SIZE, borderRadius: FAB_SIZE / 2, overflow: 'hidden' },
        ]}
      >
        <LinearGradient
          colors={[colors.primary, colors.primaryDeep]}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="add" size={32} color={colors.onPrimary} />
        </LinearGradient>
      </Pressable>
    </View>
  );
}
