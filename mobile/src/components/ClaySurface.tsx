import React from 'react';
import { StyleSheet, View, type BoxShadowValue, type ViewProps } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { clay, useTheme } from '@/theme';

type Props = ViewProps & {
  radius: number;
  /** Matte body colour. */
  fill: string;
  /** `primary` swaps the inner light and shade for the terracotta pair. */
  tone?: 'surface' | 'primary';
  /** 0..1 strength of the inner light. */
  light?: number;
  /** No depth at all (disabled pieces). */
  flat?: boolean;
  /** Press progress (0 rest, 1 pressed): the drop shadow tightens and a dent fades in. */
  press?: SharedValue<number>;
  /** Painted over `fill` and under the inner light and shade, e.g. a gradient. */
  face?: React.ReactNode;
};

type Geometry = { x: number; y: number; blur: number };

const layerShadow = ({ x, y, blur }: Geometry, color: string, inset = false): BoxShadowValue => ({
  offsetX: x,
  offsetY: y,
  blurRadius: blur,
  color,
  inset,
});

/** Scales the alpha of a #RRGGBBAA colour. */
function fade(color: string, amount: number): string {
  const alpha = Math.round(parseInt(color.slice(7, 9), 16) * amount);
  return `${color.slice(0, 7)}${alpha.toString(16).padStart(2, '0')}`;
}

const clamp = (v: number) => {
  'worklet';
  return Math.min(1, Math.max(0, v));
};

/**
 * Thick matte clay in four static shadow layers: wide soft drop, tight contact shadow,
 * inner light on the top-left edge and inner shade on the bottom-right edge. A second
 * "dented" set cross-fades in on press, so only opacity ever animates.
 *
 * The inner layers are separate views above `face`, because a view's inset shadow is
 * painted under its children. Android draws inset shadows from 10 and drop shadows from 9;
 * below that the fill colour alone separates the piece.
 */
export function ClaySurface({ radius, fill, tone = 'surface', light = 1, flat, press, face, style, children, ...rest }: Props) {
  const { colors } = useTheme();
  const primary = tone === 'primary';
  const highlight = fade(primary ? colors.clayHighlightOnPrimary : colors.clayHighlight, light);
  const shade = primary ? colors.clayShadeOnPrimary : colors.clayShade;
  const g = clay.shadow;

  const restStyle = useAnimatedStyle(() => ({ opacity: 1 - clamp(press?.value ?? 0) }));
  const pressedStyle = useAnimatedStyle(() => ({ opacity: clamp(press?.value ?? 0) }));

  const layer = [StyleSheet.absoluteFill, { borderRadius: radius, pointerEvents: 'none' as const }];

  return (
    <View {...rest} style={[{ borderRadius: radius }, style]}>
      {flat ? null : (
        <>
          <Animated.View
            style={[layer, { boxShadow: [layerShadow(g.drop, colors.clayDrop), layerShadow(g.contact, colors.clayContact)] }, restStyle]}
          />
          {press ? (
            <Animated.View style={[layer, { boxShadow: [layerShadow(g.pressedDrop, colors.clayContact)] }, pressedStyle]} />
          ) : null}
        </>
      )}
      <View style={[layer, { backgroundColor: fill, overflow: 'hidden' }]}>{face}</View>
      {flat ? null : (
        <>
          <Animated.View
            style={[layer, { boxShadow: [layerShadow(g.highlight, highlight, true), layerShadow(g.shade, shade, true)] }, restStyle]}
          />
          {press ? (
            <Animated.View
              style={[
                layer,
                { boxShadow: [layerShadow(g.dentShade, shade, true), layerShadow(g.dentHighlight, fade(highlight, 0.5), true)] },
                pressedStyle,
              ]}
            />
          ) : null}
        </>
      )}
      {children}
    </View>
  );
}
