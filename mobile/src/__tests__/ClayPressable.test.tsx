import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { ClayPressable } from '@/components/ClayPressable';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { clay } from '@/theme';

jest.mock('@/hooks/useReduceMotion', () => ({ useReduceMotion: jest.fn(() => false) }));

function Piece({ dented }: { dented?: boolean }) {
  return (
    <ClayPressable accessibilityRole="button" accessibilityLabel="Piece" onPress={() => {}} dented={dented}>
      <Text>art</Text>
    </ClayPressable>
  );
}

const piece = () => screen.getByRole('button', { name: 'Piece' });

/** The style of the squashing view. The mock computes it on render, hence the rerender. */
async function heldStyle(props: { dented?: boolean } = {}) {
  const view = await render(<Piece {...props} />);
  await fireEvent(piece(), 'pressIn');
  await view.rerender(<Piece {...props} />);
  return StyleSheet.flatten(screen.getByText('art').parent?.props.style);
}

let now = 1000;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useReduceMotion).mockReturnValue(false);
  now = 1000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});

afterEach(() => jest.restoreAllMocks());

describe('quick tap', () => {
  it('finishes going down before it springs back', async () => {
    await render(<Piece />);
    // A fast mouse click on web: press in and out arrive together.
    await fireEvent(piece(), 'pressIn');
    await fireEvent(piece(), 'pressOut');
    expect(withTiming).toHaveBeenLastCalledWith(1, expect.objectContaining({ duration: clay.press.inMs }));
    expect(withSpring).toHaveBeenCalledWith(0, clay.press.release);
    expect(withSequence).toHaveBeenCalledTimes(1);
  });

  it('springs back at once after a hold', async () => {
    await render(<Piece />);
    await fireEvent(piece(), 'pressIn');
    now += clay.press.inMs + 1;
    await fireEvent(piece(), 'pressOut');
    expect(withSpring).toHaveBeenCalledWith(0, clay.press.release);
    expect(withSequence).not.toHaveBeenCalled();
  });

  it('still shows the press with Reduce Motion, without a spring', async () => {
    jest.mocked(useReduceMotion).mockReturnValue(true);
    await render(<Piece />);
    await fireEvent(piece(), 'pressIn');
    await fireEvent(piece(), 'pressOut');
    expect(withSequence).toHaveBeenCalledTimes(1);
    expect(withSpring).not.toHaveBeenCalled();
  });
});

describe('what shows while held', () => {
  it('squashes deeply', async () => {
    const { scaleX, scaleY, translateY } = clay.press;
    const [y, x, h] = (await heldStyle()).transform as unknown as Record<string, number>[];
    expect(y.translateY).toBeCloseTo(translateY);
    expect(x.scaleX).toBeCloseTo(scaleX);
    expect(h.scaleY).toBeCloseTo(scaleY);
  });

  it('dims a piece with no clay body, also with Reduce Motion', async () => {
    jest.mocked(useReduceMotion).mockReturnValue(true);
    const style = await heldStyle();
    expect(style.opacity).toBeCloseTo(1 - clay.press.dim);
    expect(style.transform).toEqual([{ translateY: 0 }, { scaleX: 1 }, { scaleY: 1 }]);
  });

  it('leaves a dented piece opaque', async () => {
    expect((await heldStyle({ dented: true })).opacity).toBe(1);
  });
});
