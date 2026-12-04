import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/theme';

import { SceneObject, type SceneFrame } from '../SceneObject';

type Props = {
  lit: boolean;
  onChange: (lit: boolean) => void;
  label?: string;
  pairedControl: string;
  frame?: SceneFrame;
  disabled?: boolean;
};

// Centered pendant lamp at the top of the scene (matches the Scene glow position).
const DEFAULT_FRAME: SceneFrame = { x: 0.4, y: 0.02, w: 0.2, h: 0.3 };

/** Pendant lamp. Controlled: the screen owns `lit`. Tap toggles. */
export function Lamp({
  lit,
  onChange,
  label = 'Living room lamp',
  pairedControl,
  frame = DEFAULT_FRAME,
  disabled,
}: Props) {
  const { colors } = useTheme();
  return (
    <SceneObject
      label={label}
      pairedControl={pairedControl}
      role="switch"
      state={{ checked: lit, disabled }}
      frame={frame}
      onPress={() => onChange(!lit)}
    >
      <View pointerEvents="none" style={{ flex: 1 }}>
        <Svg width="100%" height="100%" viewBox="0 0 60 90" preserveAspectRatio="xMidYMin meet">
          <Line x1={30} y1={0} x2={30} y2={28} stroke={colors.ink} strokeWidth={2} />
          <Path d="M 12 56 Q 14 30 30 28 Q 46 30 48 56 Z" fill={colors.primary} />
          <Rect x={14} y={54} width={32} height={4} rx={2} fill={colors.primaryDeep} />
          <Circle cx={30} cy={64} r={7} fill={lit ? colors.glow : colors.inkFaint} />
          <Line x1={44} y1={56} x2={44} y2={78} stroke={colors.inkMuted} strokeWidth={1.5} />
          <Circle cx={44} cy={80} r={3} fill={colors.inkMuted} />
        </Svg>
      </View>
    </SceneObject>
  );
}
