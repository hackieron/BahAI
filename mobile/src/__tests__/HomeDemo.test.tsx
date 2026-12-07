import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Text } from 'react-native';

import { HomeDemo } from '@/features/home/HomeDemo';
import { ThemeProvider, useTheme } from '@/theme';

function ModeProbe() {
  const { mode } = useTheme();
  return <Text>{mode === 'night' ? 'probe-night' : 'probe-day'}</Text>;
}

async function renderHome() {
  await render(
    <ThemeProvider>
      <HomeDemo />
      <ModeProbe />
    </ThemeProvider>,
  );
}

const lamp = () => screen.getByRole('switch', { name: 'Living room lamp' });
const nightSwitch = () => screen.getByRole('switch', { name: 'Night mode' });

describe('Home demo', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts in day with the lamp off and the switch off', async () => {
    await renderHome();
    expect(screen.getByText('probe-day')).toBeTruthy();
    expect(lamp().props.accessibilityState).toEqual(expect.objectContaining({ checked: false }));
    expect(nightSwitch().props.value).toBe(false);
  });

  it('pressing the lamp toggles day and night, and the switch follows', async () => {
    await renderHome();

    await fireEvent.press(lamp());
    expect(screen.getByText('probe-night')).toBeTruthy();
    expect(nightSwitch().props.value).toBe(true);
    expect(lamp().props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));

    await fireEvent.press(lamp());
    expect(screen.getByText('probe-day')).toBeTruthy();
    expect(nightSwitch().props.value).toBe(false);
  });

  it('the labeled Switch toggles day and night, and the lamp follows', async () => {
    await renderHome();

    await fireEvent(nightSwitch(), 'valueChange', true);
    expect(screen.getByText('probe-night')).toBeTruthy();
    expect(lamp().props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));

    await fireEvent(nightSwitch(), 'valueChange', false);
    expect(screen.getByText('probe-day')).toBeTruthy();
  });

  it('gives haptic feedback when the lamp is pressed', async () => {
    await renderHome();
    await fireEvent(lamp(), 'pressIn');
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });
});
