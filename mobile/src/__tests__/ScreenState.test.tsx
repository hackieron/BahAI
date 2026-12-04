import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';

import { ScreenState } from '@/components/ScreenState';
import { ThemeProvider } from '@/theme';

const wrap = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

describe('ScreenState', () => {
  it('shows children when ready', async () => {
    await wrap(<ScreenState state="ready"><Text>content</Text></ScreenState>);
    expect(screen.getByText('content')).toBeTruthy();
  });

  it('shows a loading indicator', async () => {
    await wrap(<ScreenState state="loading" />);
    expect(screen.getByRole('progressbar', { name: 'Loading' })).toBeTruthy();
  });

  it('error state retries', async () => {
    const onRetry = jest.fn();
    await wrap(<ScreenState state="error" message="Could not load." onRetry={onRetry} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('empty state offers the primary action', async () => {
    const onAction = jest.fn();
    await wrap(<ScreenState state="empty" actionLabel="Add chore" onAction={onAction} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add chore' }));
    expect(onAction).toHaveBeenCalled();
  });

  it('offline keeps cached content with a banner', async () => {
    await wrap(<ScreenState state="offline"><Text>cached</Text></ScreenState>);
    expect(screen.getByText('cached')).toBeTruthy();
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
