import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useTheme } from '@/theme';

import { SceneContext } from './SceneContext';

/**
 * Named layers, back to front. Real art replaces the SVG placeholders per layer
 * (same names, same frames) so the screens do not change when art lands.
 */
export const SCENE_LAYERS = ['wall', 'floor', 'window', 'decor', 'night-overlay', 'objects'] as const;
export type SceneLayerName = (typeof SCENE_LAYERS)[number];

type Props = {
  room: 'living-room';
  width: number;
  height: number;
  /** Interactive objects (SceneObject), drawn on the top layer. */
  children?: React.ReactNode;
};

export function Scene({ room, width, height, children }: Props) {
  const { colors, isNight, motion } = useTheme();
  const reduceMotion = useReduceMotion();
  const night = useSharedValue(isNight ? 1 : 0);

  useEffect(() => {
    const target = isNight ? 1 : 0;
    // Reduce Motion: instant switch, no animation.
    night.value = reduceMotion ? target : withTiming(target, { duration: motion.durations.scene });
  }, [isNight, reduceMotion, motion.durations.scene, night]);

  const nightOverlay = useAnimatedStyle(() => ({ opacity: night.value * 0.55 }));
  const nightSky = useAnimatedStyle(() => ({ opacity: night.value }));
  const lampGlow = useAnimatedStyle(() => ({ opacity: 0.35 + night.value * 0.65 }));

  const floorY = height * 0.72;
  const winW = width * 0.3;
  const winX = width * 0.62;
  const winY = height * 0.12;
  const winH = height * 0.4;

  return (
    <SceneContext.Provider value={{ width, height }}>
      <View
        style={{ width, height, overflow: 'hidden' }}
        testID={`scene-${room}`}
      >
        <SceneArt name="wall">
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.primarySoft} />
                <Stop offset="1" stopColor={colors.canvasDeep} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={width} height={height} fill="url(#wall)" />
          </Svg>
        </SceneArt>

        <SceneArt name="floor">
          <Svg width={width} height={height}>
            <Rect x={0} y={floorY} width={width} height={height - floorY} fill={colors.primaryDeep} opacity={0.55} />
          </Svg>
        </SceneArt>

        <SceneArt name="window">
          <Svg width={width} height={height}>
            <Path
              d={`M ${winX} ${winY + winH} L ${winX} ${winY + winW / 2} A ${winW / 2} ${winW / 2} 0 0 1 ${winX + winW} ${winY + winW / 2} L ${winX + winW} ${winY + winH} Z`}
              fill={colors.glow}
            />
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, nightSky]}>
            <Svg width={width} height={height}>
              <Path
                d={`M ${winX} ${winY + winH} L ${winX} ${winY + winW / 2} A ${winW / 2} ${winW / 2} 0 0 1 ${winX + winW} ${winY + winW / 2} L ${winX + winW} ${winY + winH} Z`}
                fill={colors.night}
              />
              <Circle cx={winX + winW * 0.65} cy={winY + winH * 0.3} r={6} fill={colors.glow} />
            </Svg>
          </Animated.View>
        </SceneArt>

        <SceneArt name="decor">
          <Svg width={width} height={height}>
            <Rect x={width * 0.06} y={floorY - height * 0.14} width={width * 0.1} height={height * 0.14} rx={8} fill={colors.primary} />
            <Circle cx={width * 0.11} cy={floorY - height * 0.2} r={height * 0.07} fill={colors.success} opacity={0.85} />
          </Svg>
          <Animated.View style={[StyleSheet.absoluteFill, lampGlow]} pointerEvents="none">
            <Svg width={width} height={height}>
              <Circle cx={width * 0.5} cy={height * 0.3} r={height * 0.28} fill={colors.glow} opacity={0.35} />
            </Svg>
          </Animated.View>
        </SceneArt>

        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.night }, nightOverlay]}
          testID="scene-night-overlay"
        />

        <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="scene-layer-objects">
          {children}
        </View>
      </View>
    </SceneContext.Provider>
  );
}

function SceneArt({ name, children }: { name: SceneLayerName; children: React.ReactNode }) {
  // Decorative: hidden from screen readers, controls live in SceneObject + plain controls.
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      testID={`scene-layer-${name}`}
    >
      {children}
    </View>
  );
}
