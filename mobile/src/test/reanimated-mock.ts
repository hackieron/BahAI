/**
 * Minimal Reanimated stand-in for Jest. The real JS fallback needs native modules that do not
 * exist in Node. `withTiming` / `withSpring` are jest.fn so tests can assert whether animation ran.
 */
import React from 'react';
import { ScrollView, View } from 'react-native';

const useSharedValue = <T,>(initial: T) => React.useRef({ value: initial }).current;

export const withTiming = jest.fn(<T,>(toValue: T) => toValue);
export const withSpring = jest.fn(<T,>(toValue: T) => toValue);
export const useReducedMotion = jest.fn(() => false);
/** Resolves to the last step; the first argument may be the ReduceMotion setting. */
export const withSequence = jest.fn((...steps: unknown[]) => steps[steps.length - 1]);

export const ReduceMotion = { System: 'system', Always: 'always', Never: 'never' };
export const Easing = { quad: (t: number) => t, out: (fn: (t: number) => number) => fn };

export const Extrapolation = { CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity' };

export function interpolate(x: number, input: number[], output: number[]): number {
  if (x <= input[0]) return output[0];
  const last = input.length - 1;
  if (x >= input[last]) return output[last];
  for (let i = 0; i < last; i++) {
    if (x <= input[i + 1]) {
      const t = (x - input[i]) / (input[i + 1] - input[i]);
      return output[i] + t * (output[i + 1] - output[i]);
    }
  }
  return output[last];
}

export const mockReanimated = {
  __esModule: true,
  default: { View, ScrollView },
  useSharedValue,
  useAnimatedStyle: (fn: () => object) => fn(),
  useAnimatedScrollHandler: () => () => {},
  withTiming,
  withSpring,
  withSequence,
  useReducedMotion,
  ReduceMotion,
  Easing,
  interpolate,
  Extrapolation,
};
