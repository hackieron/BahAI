import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { withSpring, withTiming } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { ThemeProvider, clay } from '@/theme';

jest.mock('@/hooks/useReduceMotion', () => ({ useReduceMotion: jest.fn(() => false) }));

async function setup(props: Partial<React.ComponentProps<typeof Button>> = {}) {
  const onPress = jest.fn();
  await render(
    <ThemeProvider>
      <Button label="Save" onPress={onPress} {...props} />
    </ThemeProvider>,
  );
  return { onPress, button: screen.getByRole('button', { name: 'Save' }) };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useReduceMotion).mockReturnValue(false);
});

describe.each(['primary', 'secondary', 'danger', 'text'] as const)('%s button', (variant) => {
  it('buzzes on press in, wobbles back and presses', async () => {
    const { button, onPress } = await setup({ variant });
    await fireEvent(button, 'pressIn');
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
    await fireEvent(button, 'pressOut');
    expect(withSpring).toHaveBeenCalledWith(0, clay.press.release);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['disabled', { disabled: true }, false],
    ['loading', { loading: true }, true],
  ])('does not press, squash or buzz when %s', async (_name, state, busy) => {
    const { button, onPress } = await setup({ variant, ...state });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true, busy });
    await fireEvent(button, 'pressIn');
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(withTiming).not.toHaveBeenCalled();
  });
});

describe('Button with Reduce Motion', () => {
  it('fades the dent and keeps the buzz, with no spring', async () => {
    jest.mocked(useReduceMotion).mockReturnValue(true);
    const { button } = await setup();
    await fireEvent(button, 'pressIn');
    await fireEvent(button, 'pressOut');
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    expect(withTiming).toHaveBeenCalledWith(1, expect.objectContaining({ reduceMotion: 'never' }));
    expect(withTiming).toHaveBeenCalledWith(0, expect.objectContaining({ reduceMotion: 'never' }));
    expect(withSpring).not.toHaveBeenCalled();
  });
});

describe('Button without haptics', () => {
  it('still presses when the device cannot buzz', async () => {
    jest.mocked(Haptics.impactAsync).mockRejectedValueOnce(new Error('unavailable'));
    const { button, onPress } = await setup();
    await fireEvent(button, 'pressIn');
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
