import React from 'react';
import { View } from 'react-native';

import { ClayPressable } from '@/components/ClayPressable';
import { minTouch } from '@/theme';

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
  const { width, height } = useSceneSize();

  const w = Math.max(frame.w * width, minTouch);
  const h = Math.max(frame.h * height, minTouch);

  return (
    <View style={{ position: 'absolute', left: frame.x * width, top: frame.y * height, width: w, height: h }}>
      <ClayPressable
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
        style={{ flex: 1 }}
      >
        {children}
      </ClayPressable>
    </View>
  );
}
