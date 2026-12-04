import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { TabBar } from '@/components/TabBar';
import { ThemeProvider } from '@/theme';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const state = {
  index: 0,
  routes: ['index', 'chores', 'bills', 'groceries'].map((name) => ({ key: name, name })),
};

async function renderBar() {
  const emit = jest.fn(() => ({ defaultPrevented: false }));
  await render(
    <ThemeProvider>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      <TabBar {...({ state, emitter: { emit }, navigateToTab: jest.fn() } as any)} />
    </ThemeProvider>,
  );
}

describe('TabBar add FAB', () => {
  it('is announced as disabled while it has no action', async () => {
    await renderBar();
    const fab = screen.getByRole('button', { name: 'Add new' });
    expect(fab.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    expect(fab.props.accessibilityHint).toBe('Not available yet');
  });

  it('does nothing when pressed', async () => {
    await renderBar();
    await fireEvent.press(screen.getByRole('button', { name: 'Add new' }));
  });
});
