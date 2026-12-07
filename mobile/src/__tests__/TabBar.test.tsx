import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { withSpring, withTiming } from 'react-native-reanimated';

import { TabBar } from '@/components/TabBar';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { ThemeProvider, clay, minTouch } from '@/theme';

jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native');
  return { LinearGradient: View };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/hooks/useReduceMotion', () => ({ useReduceMotion: jest.fn(() => false) }));

const names = ['index', 'chores', 'bills', 'groceries'];

function setup(index = 0) {
  const navigateToTab = jest.fn();
  const emit = jest.fn(() => ({ defaultPrevented: false }));
  const props = {
    state: { index, routes: names.map((name) => ({ key: `${name}-k`, name })) },
    emitter: { emit },
    navigateToTab,
  } as never;
  return { navigateToTab, emit, ui: render(<ThemeProvider><TabBar {...(props as object as React.ComponentProps<typeof TabBar>)} /></ThemeProvider>) };
}

describe('TabBar accessibility', () => {
  it('exposes four labelled tabs with selected state', async () => {
    const { ui } = setup(1);
    await ui;
    for (const label of ['Home', 'Chores', 'Bills', 'Groceries']) {
      expect(screen.getByRole('tab', { name: label })).toBeTruthy();
    }
    expect(screen.getByRole('tab', { name: 'Chores' }).props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByRole('tab', { name: 'Home' }).props.accessibilityState).toEqual({ selected: false });
  });

  it('navigates when an unfocused tab is pressed', async () => {
    const { navigateToTab, ui } = setup(0);
    await ui;
    await fireEvent.press(screen.getByRole('tab', { name: 'Bills' }));
    expect(navigateToTab).toHaveBeenCalledWith('bills-k');
  });

  it('does not navigate when the focused tab is pressed', async () => {
    const { navigateToTab, ui } = setup(0);
    await ui;
    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
    expect(navigateToTab).not.toHaveBeenCalled();
  });

  it('has a labelled FAB button of at least the minimum touch size', async () => {
    const { ui } = setup();
    await ui;
    const fab = screen.getByRole('button', { name: 'Add new' });
    const flat = Object.assign({}, ...[fab.props.style].flat(Infinity).filter(Boolean));
    expect(flat.width).toBeGreaterThanOrEqual(minTouch);
    expect(flat.height).toBeGreaterThanOrEqual(minTouch);
  });
});

describe('TabBar press feedback', () => {
  beforeEach(() => jest.clearAllMocks());

  it('squashes with one soft haptic and wobbles back', async () => {
    const { ui } = setup(0);
    await ui;
    await fireEvent(screen.getByRole('tab', { name: 'Bills' }), 'pressIn');
    await fireEvent(screen.getByRole('tab', { name: 'Bills' }), 'pressOut');
    expect(withTiming).toHaveBeenCalledWith(1, expect.anything());
    expect(withSpring).toHaveBeenCalledWith(0, clay.press.release);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(clay.press.haptic.ios);
  });

  it('does not squash or buzz the disabled add button', async () => {
    const { ui } = setup(0);
    await ui;
    await fireEvent(screen.getByRole('button', { name: 'Add new' }), 'pressIn');
    expect(withTiming).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
  });

  it('does not spring with Reduce Motion on, but keeps the haptic', async () => {
    jest.mocked(useReduceMotion).mockReturnValue(true);
    const { ui } = setup(0);
    await ui;
    await fireEvent(screen.getByRole('tab', { name: 'Bills' }), 'pressIn');
    await fireEvent(screen.getByRole('tab', { name: 'Bills' }), 'pressOut');
    expect(withSpring).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });
});
