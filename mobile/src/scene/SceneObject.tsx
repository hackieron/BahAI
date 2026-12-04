import * as Haptics from 'expo-haptics';
import React from 'react';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useReduceMotion } from '@/hooks/useReduceMotion';
import { minTouch, useTheme } from '@/theme';

import { useSceneSize } from './SceneContext';

/** Normalized 0..1 rectangle inside the scene. */
export type SceneFrame = { x: number; y: number; w: number; h: number };

export type SceneObjectState = {
  checked?: boolean;
  selected?: boolean;
  expanded?: boolean;
  disabled?: boolean;
};

export type SceneObjectProps = {
  label: string;
  /** Name of the plain control that does the same thing (required: scene objects are shortcuts). */
  pairedControl: string;
  frame: SceneFrame;
  onPress: () => void;
  role?: 'button' | 'switch' | 'checkbox';
  state?: SceneObjectState;
  children?: React.ReactNode;
};

export function SceneObject({
  label,
  pairedControl,
  frame,
  onPress,
  role = 'button',
  state,
  children,
}: SceneObjectProps) {
  const { motion } = useTheme();
  const reduceMotion = useReduceMotion();
  const { width, height } = useSceneSize();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const setPressed = (pressed: boolean) => {
    const target = pressed ? motion.pressScale : 1;
    // Reduce Motion: no spring, jump to the value.
    scale.value = reduceMotion ? target : withSpring(target, motion.springBouncy);
  };

  const handlePressIn = () => {
    setPressed(true);
    if (!state?.disabled) void Haptics.selectionAsync();
  };

  const w = Math.max(frame.w * width, minTouch);
  const h = Math.max(frame.h * height, minTouch);

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: frame.x * width,
          top: frame.y * height,
          width: w,
          height: h,
        },
        animatedStyle,
      ]}
    >
      <Pressable
        accessible
        accessibilityRole={role}
        accessibilityLabel={label}
        accessibilityHint={`Same as the ${pairedControl} below`}
        accessibilityState={{
          checked: state?.checked,
          selected: state?.selected,
          expanded: state?.expanded,
          disabled: state?.disabled,
        }}
        disabled={state?.disabled}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={() => setPressed(false)}
        style={{ flex: 1 }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
