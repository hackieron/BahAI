import { useReducedMotion } from 'react-native-reanimated';

/** True when the OS Reduce Motion setting is on. Wrapped so tests can mock it. */
export function useReduceMotion(): boolean {
  return useReducedMotion();
}
