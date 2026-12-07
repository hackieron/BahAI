import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';

import { useTheme } from '@/theme';

import { SceneObject, type SceneFrame } from '../SceneObject';

type Props = {
  onPress: () => void;
  label?: string;
  pairedControl: string;
  frame?: SceneFrame;
  disabled?: boolean;
};

// Front door on the left side of the room, resting on the floor line.
const DEFAULT_FRAME: SceneFrame = { x: 0.17, y: 0.22, w: 0.2, h: 0.5 };

/**
 * Placeholder front door. Tapping it is a shortcut for the plain button named in `pairedControl`.
 * (The swing-open animation arrives with the real room art.)
 */
export function Door({
  onPress,
  label = 'Front door',
  pairedControl,
  frame = DEFAULT_FRAME,
  disabled,
}: Props) {
  const { colors } = useTheme();
  return (
    <SceneObject
      label={label}
      pairedControl={pairedControl}
      role="button"
      state={{ disabled }}
      frame={frame}
      onPress={onPress}
    >
      <View pointerEvents="none" style={{ flex: 1 }}>
        <Svg width="100%" height="100%" viewBox="0 0 60 100" preserveAspectRatio="xMidYMax meet">
          <Rect x={4} y={2} width={52} height={96} rx={6} fill={colors.primaryDeep} />
          <Rect x={10} y={8} width={40} height={38} rx={4} fill={colors.primary} />
          <Rect x={10} y={52} width={40} height={40} rx={4} fill={colors.primary} />
          <Circle cx={44} cy={56} r={3.5} fill={colors.glow} />
        </Svg>
      </View>
    </SceneObject>
  );
}
