import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { withSpring } from 'react-native-reanimated';

import { useReduceMotion } from '@/hooks/useReduceMotion';
import { Scene } from '@/scene/Scene';
import { withTiming } from 'react-native-reanimated';
import { SceneObject } from '@/scene/SceneObject';
import { ThemeProvider, clay, useTheme } from '@/theme';

jest.mock('@/hooks/useReduceMotion', () => ({ useReduceMotion: jest.fn(() => false) }));

const frame = { x: 0.1, y: 0.1, w: 0.2, h: 0.2 };

async function renderObject(onPress = jest.fn()) {
  await render(
    <ThemeProvider>
      <Scene room="living-room" width={400} height={300}>
        <SceneObject
          label="Test lamp"
          pairedControl="Test switch"
          role="switch"
          state={{ checked: true }}
          frame={frame}
          onPress={onPress}
        >
          <Text>art</Text>
        </SceneObject>
      </Scene>
    </ThemeProvider>,
  );
  return onPress;
}

describe('SceneObject accessibility', () => {
  it('exposes label, role, state and a hint naming the plain control', async () => {
    await renderObject();
    const obj = screen.getByRole('switch', { name: 'Test lamp' });
    expect(obj.props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
    expect(obj.props.accessibilityHint).toBe('Same as the Test switch below');
  });

  it('calls onPress', async () => {
    const onPress = await renderObject();
    await fireEvent.press(screen.getByRole('switch', { name: 'Test lamp' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('Reduce Motion', () => {
  beforeEach(() => jest.clearAllMocks());

  it('wobbles back with the clay spring when motion is allowed', async () => {
    (useReduceMotion as jest.Mock).mockReturnValue(false);
    await renderObject();
    await fireEvent(screen.getByRole('switch', { name: 'Test lamp' }), 'pressIn');
    await fireEvent(screen.getByRole('switch', { name: 'Test lamp' }), 'pressOut');
    expect(withSpring).toHaveBeenCalledWith(0, clay.press.release);
  });

  it('skips the spring when Reduce Motion is on', async () => {
    (useReduceMotion as jest.Mock).mockReturnValue(true);
    await renderObject();
    await fireEvent(screen.getByRole('switch', { name: 'Test lamp' }), 'pressIn');
    await fireEvent(screen.getByRole('switch', { name: 'Test lamp' }), 'pressOut');
    expect(withSpring).not.toHaveBeenCalled();
  });

  function Toggler() {
    const { toggleMode } = useTheme();
    return <Text onPress={toggleMode}>toggle</Text>;
  }

  it('switches the scene day/night instantly when Reduce Motion is on', async () => {
    (useReduceMotion as jest.Mock).mockReturnValue(true);
    await render(
      <ThemeProvider>
        <Scene room="living-room" width={400} height={300} />
        <Toggler />
      </ThemeProvider>,
    );
    jest.clearAllMocks();
    await fireEvent.press(screen.getByText('toggle'));
    expect(withTiming).not.toHaveBeenCalled();
  });

  it('crossfades with a timed animation when motion is allowed', async () => {
    (useReduceMotion as jest.Mock).mockReturnValue(false);
    await render(
      <ThemeProvider>
        <Scene room="living-room" width={400} height={300} />
        <Toggler />
      </ThemeProvider>,
    );
    jest.clearAllMocks();
    await fireEvent.press(screen.getByText('toggle'));
    expect(withTiming).toHaveBeenCalledWith(1, { duration: 600 });
  });
});
