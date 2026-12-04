import { act, renderHook } from '@testing-library/react-native';
import React from 'react';

import { dayColors, nightColors, minTouch, motion, radius, spacing } from '@/theme';
import { ThemeProvider, useTheme } from '@/theme';

describe('theme tokens', () => {
  it('day tokens match DESIGN.md', () => {
    expect(dayColors.canvas).toBe('#F6DCCB');
    expect(dayColors.surface).toBe('#FFF6EF');
    expect(dayColors.primary).toBe('#B15629');
    expect(dayColors.ink).toBe('#4A2817');
    expect(radius).toEqual({ chip: 12, control: 16, card: 22, sheet: 32, pill: 999 });
    expect(spacing).toEqual([4, 8, 12, 16, 20, 24, 32, 40]);
    expect(motion.springBouncy).toEqual({ damping: 12, stiffness: 220 });
    expect(motion.durations).toEqual({ tap: 120, small: 200, medium: 320, scene: 600 });
    expect(minTouch).toBeGreaterThanOrEqual(44);
  });

  it('night defines every day token, with warm dark cards and cream text', () => {
    expect(Object.keys(nightColors).sort()).toEqual(Object.keys(dayColors).sort());
    expect(nightColors.surface).toBe('#3B2519');
    expect(nightColors.night).toBe('#3A2A3F');
    expect(nightColors.ink).not.toBe(dayColors.ink);
  });

  it("ThemeProvider exposes day then night colors and toggles", async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => <ThemeProvider>{children}</ThemeProvider>;
    const { result } = await renderHook(() => useTheme(), { wrapper });
    expect(result.current.mode).toBe('day');
    expect(result.current.colors).toEqual(dayColors);

    await act(async () => result.current.toggleMode());
    expect(result.current.mode).toBe('night');
    expect(result.current.colors).toEqual(nightColors);

    await act(async () => result.current.setMode('day'));
    expect(result.current.isNight).toBe(false);
  });

  it("useTheme throws outside the provider", async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(renderHook(() => useTheme())).rejects.toThrow(/ThemeProvider/);
  });
});
