import React from 'react';
import { Switch, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { SceneScreen } from '@/components/SceneScreen';
import { Lamp } from '@/scene/objects/Lamp';
import { minTouch, shadowStyle, useTheme } from '@/theme';

const SWITCH_LABEL = 'Night mode';

/** Phase 0 demo: the lamp and a plain Switch both toggle day/night. */
export function HomeDemo({ headerRight }: { headerRight?: React.ReactNode }) {
  const { colors, radius, spacing, shadow, isNight, setMode } = useTheme();
  const setNight = (night: boolean) => setMode(night ? 'night' : 'day');
  // react-native-web ignores thumbColor/trackColor.true when on (default is teal); these props exist
  // only there, so they are not in the RN types.
  const webSwitchColors = { activeThumbColor: colors.surface, activeTrackColor: colors.primary };

  return (
    <SceneScreen
      eyebrow="Welcome home"
      title="Home"
      headerRight={headerRight}
      sceneObjects={
        <Lamp lit={isNight} onChange={setNight} pairedControl={`${SWITCH_LABEL} switch`} />
      }
    >
      <View
        style={[
          shadowStyle(shadow.card),
          { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing[4] },
        ]}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: minTouch,
            gap: spacing[3],
          }}
        >
          <View style={{ flex: 1 }}>
            <AppText variant="callout" weight={700}>
              {SWITCH_LABEL}
            </AppText>
            <AppText variant="footnote" muted>
              Same as tapping the lamp in the room.
            </AppText>
            <AppText variant="footnote" weight={700} accessibilityLiveRegion="polite">
              {isNight ? 'Right now: night' : 'Right now: day'}
            </AppText>
          </View>
          <Switch
            accessibilityRole="switch"
            accessibilityLabel={SWITCH_LABEL}
            testID="night-switch"
            value={isNight}
            onValueChange={setNight}
            trackColor={{ false: colors.line, true: colors.primary }}
            thumbColor={colors.surface}
            ios_backgroundColor={colors.line}
            {...webSwitchColors}
          />
        </View>
      </View>
    </SceneScreen>
  );
}
