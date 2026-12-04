import React from 'react';
import { View } from 'react-native';

import { shadowStyle, useTheme } from '@/theme';

import { AppText } from './AppText';
import { SceneScreen } from './SceneScreen';

/** Phase 0 placeholder for tabs whose features arrive later. */
export function PlaceholderScreen({ title, message }: { title: string; message: string }) {
  const { colors, radius, spacing, shadow } = useTheme();
  return (
    <SceneScreen title={title}>
      <View
        style={[
          shadowStyle(shadow.card),
          { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing[4] },
        ]}
      >
        <AppText variant="callout">{message}</AppText>
        <AppText variant="footnote" muted>
          Coming soon.
        </AppText>
      </View>
    </SceneScreen>
  );
}
