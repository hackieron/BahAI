import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';

import { ThemeProvider, useTheme } from '@/theme';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockScheme = jest.requireMock('react-native/Libraries/Utilities/useColorScheme')
  .default as jest.Mock;

function Probe() {
  const { mode, setMode } = useTheme();
  return (
    <Text onPress={() => setMode('day')}>{mode}</Text>
  );
}

describe('system color scheme', () => {
  it('starts in night when the system is dark', async () => {
    mockScheme.mockReturnValue('dark');
    await render(<ThemeProvider><Probe /></ThemeProvider>);
    expect(screen.getByText('night')).toBeTruthy();
  });

  it('starts in day when the system is light', async () => {
    mockScheme.mockReturnValue('light');
    await render(<ThemeProvider><Probe /></ThemeProvider>);
    expect(screen.getByText('day')).toBeTruthy();
  });

  it('an explicit initialMode wins over the system', async () => {
    mockScheme.mockReturnValue('dark');
    await render(<ThemeProvider initialMode="day"><Probe /></ThemeProvider>);
    expect(screen.getByText('day')).toBeTruthy();
  });

  it('a later system change does not override the user choice', async () => {
    mockScheme.mockReturnValue('dark');
    const ui = <ThemeProvider><Probe /></ThemeProvider>;
    const view = await render(ui);
    mockScheme.mockReturnValue('light');
    await view.rerender(ui);
    expect(screen.getByText('night')).toBeTruthy();
  });
});
