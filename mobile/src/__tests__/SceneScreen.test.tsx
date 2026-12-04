import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { SceneScreen } from '@/components/SceneScreen';
import { ThemeProvider } from '@/theme';

describe('SceneScreen touch layering', () => {
  it('lets taps pass through the scroll layer to scene objects (web content container regression)', async () => {
    await render(
      <ThemeProvider>
        <SceneScreen title="Home" sceneObjects={<Text>object</Text>}>
          <Text>sheet</Text>
        </SceneScreen>
      </ThemeProvider>,
    );
    const scroll = screen.getByTestId('scene-scroll');
    expect(scroll.props.pointerEvents).toBe('box-none');
    // The full-height content container must not capture touches either.
    const content = StyleSheet.flatten(scroll.props.contentContainerStyle);
    expect(content.pointerEvents).toBe('box-none');
    expect(content.flexGrow).toBe(1);
    expect(screen.getByText('object')).toBeTruthy();
    expect(screen.getByText('sheet')).toBeTruthy();
  });
});
