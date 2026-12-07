import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReduceMotion } from '@/hooks/useReduceMotion';
import { Scene } from '@/scene/Scene';
import { sceneHeightRatio, shadowStyle, useTheme } from '@/theme';

import { AppText } from './AppText';
import { useTabBarClearance } from './tabBarMetrics';

type Props = {
  title: string;
  /** Small muted line above the title (greeting). */
  eyebrow?: string;
  /** Interactive scene objects, rendered on the scene's top layer. */
  sceneObjects?: React.ReactNode;
  /** Control at the top right of the scene (e.g. the account button). */
  headerRight?: React.ReactNode;
  /** Space under the sheet content. Defaults to clearing the tab bar. */
  bottomInset?: number;
  children: React.ReactNode;
};

/**
 * Scene header (~40% of the screen) + a cream content sheet that overlaps it and scrolls over it.
 * The scene moves at 0.4x and fades while the sheet scrolls. Reduce Motion: no movement, fade only.
 */
export function SceneScreen({
  title,
  eyebrow,
  sceneObjects,
  headerRight,
  bottomInset,
  children,
}: Props) {
  const { colors, radius, spacing, shadow, motion } = useTheme();
  const reduceMotion = useReduceMotion();
  const insets = useSafeAreaInsets();
  const tabBarClearance = useTabBarClearance();
  const { width, height } = useWindowDimensions();

  const sceneHeight = Math.round(height * sceneHeightRatio);
  const scrollY = useSharedValue(0);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  const sceneStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, sceneHeight * 0.8], [1, 0.25], Extrapolation.CLAMP),
    transform: [{ translateY: reduceMotion ? 0 : -scrollY.value * motion.parallax }],
  }));

  return (
    <View style={styles.root}>
      <LinearGradient colors={[colors.canvas, colors.canvasDeep]} style={StyleSheet.absoluteFill} />

      <Animated.View style={[styles.scene, { height: sceneHeight }, sceneStyle]}>
        <Scene room="living-room" width={width} height={sceneHeight}>
          {sceneObjects}
        </Scene>
      </Animated.View>

      {/* Title on a soft cream scrim so contrast holds on any art. */}
      <View
        pointerEvents="none"
        style={[
          styles.scrim,
          {
            top: insets.top + spacing[1],
            left: spacing[3],
            backgroundColor: colors.surfaceGlass,
            borderRadius: radius.card,
            paddingHorizontal: spacing[3],
            paddingVertical: spacing[2],
          },
        ]}
      >
        {eyebrow ? (
          <AppText variant="footnote" muted>
            {eyebrow}
          </AppText>
        ) : null}
        <AppText variant="title1" accessibilityRole="header">
          {title}
        </AppText>
      </View>

      {headerRight ? (
        <View style={[styles.headerRight, { top: insets.top + spacing[1], right: spacing[3] }]}>
          {headerRight}
        </View>
      ) : null}

      {/*
        box-none on BOTH the ScrollView and its content container: on web the content container is a
        full-height `flex-grow: 1` DIV with pointer-events auto that would otherwise swallow taps meant
        for scene objects. The sheet itself stays hit-testable (default auto), so it still scrolls.
      */}
      <Animated.ScrollView
        testID="scene-scroll"
        pointerEvents="box-none"
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}
      >
        <View pointerEvents="none" style={{ height: sceneHeight - radius.sheet }} />
        <View
          style={[
            shadowStyle(shadow.card),
            {
              flexGrow: 1,
              minHeight: height - sceneHeight + radius.sheet,
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.sheet,
              borderTopRightRadius: radius.sheet,
              paddingHorizontal: spacing[4],
              paddingTop: spacing[5],
              paddingBottom: bottomInset ?? tabBarClearance,
              gap: spacing[3],
            },
          ]}
        >
          {children}
        </View>
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scene: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: { flexGrow: 1, pointerEvents: 'box-none' },
  headerRight: { position: 'absolute', zIndex: 2 },
  scrim: { position: 'absolute', maxWidth: '70%', zIndex: 1 },
});
