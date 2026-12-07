import * as Haptics from 'expo-haptics';
import React, { useRef } from 'react';
import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useReduceMotion } from '@/hooks/useReduceMotion';
import { clay } from '@/theme';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  /** Size and placement of the touch target. */
  style?: StyleProp<ViewStyle>;
  /** Look and alignment of what is inside; this is the part that squashes. */
  contentStyle?: StyleProp<ViewStyle>;
  /** Share of the full squash: 1 for buttons, less for large pieces and text links. */
  strength?: number;
  /** The child shows the press as a dent (a `ClaySurface` given `press`), so it is not dimmed. */
  dented?: boolean;
  /** A function receives the press progress, usually passed on to `ClaySurface`. */
  children?: React.ReactNode | ((press: SharedValue<number>) => React.ReactNode);
};

/** The dent is a fade, not movement, so it stays on with the system Reduce Motion setting. */
const dentTiming = { duration: clay.press.inMs, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never };

/**
 * The one place for the feel of pressing clay, and the only `Pressable` in the app: squash
 * and soft buzz on press in, a wobble back on release. With Reduce Motion there is no squash
 * or wobble, only the dent (or dim) and the buzz. A disabled piece does nothing.
 *
 * A quick tap always goes all the way down before springing back. React Native holds a press
 * for 130ms by itself, but the web reports press in and out together on a fast mouse click.
 */
export function ClayPressable({
  style,
  contentStyle,
  strength = 1,
  dented,
  children,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: Props) {
  const reduceMotion = useReduceMotion();
  const press = useSharedValue(0);
  const pressedAt = useRef(0);

  const squash = useAnimatedStyle(() => {
    const p = reduceMotion ? 0 : press.value * strength;
    const { translateY, scaleX, scaleY } = clay.press;
    return {
      opacity: dented ? 1 : 1 - Math.min(1, Math.max(0, press.value)) * clay.press.dim,
      transform: [{ translateY: p * translateY }, { scaleX: 1 + p * (scaleX - 1) }, { scaleY: 1 + p * (scaleY - 1) }],
    };
  });

  return (
    <Pressable
      {...rest}
      disabled={disabled}
      unstable_pressDelay={clay.press.delayMs}
      onPressIn={(event) => {
        if (disabled) return;
        pressedAt.current = Date.now();
        press.value = withTiming(1, dentTiming);
        const style = Platform.OS === 'android' ? clay.press.haptic.android : clay.press.haptic.ios;
        // Missing on some devices and browsers; the visual stands alone.
        Haptics.impactAsync(style as Haptics.ImpactFeedbackStyle).catch(() => {});
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        // Not gated on `disabled`: a press that starts a loading state must still let go.
        const left = pressedAt.current + clay.press.inMs - Date.now();
        const letGo = reduceMotion ? withTiming(0, dentTiming) : withSpring(0, clay.press.release);
        press.value =
          left > 0 ? withSequence(ReduceMotion.Never, withTiming(1, { ...dentTiming, duration: left }), letGo) : letGo;
        onPressOut?.(event);
      }}
      style={style}
    >
      <Animated.View style={[{ flexGrow: 1 }, contentStyle, squash]}>
        {typeof children === 'function' ? children(press) : children}
      </Animated.View>
    </Pressable>
  );
}
