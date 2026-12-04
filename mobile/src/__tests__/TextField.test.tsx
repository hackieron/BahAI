import { render, screen } from '@testing-library/react-native';
import React from 'react';

import { TextField } from '@/components/TextField';
import { ThemeProvider } from '@/theme';

const wrap = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

describe('TextField accessibility', () => {
  it('has no invalid state without an error', async () => {
    await wrap(<TextField label="Email" hint="Your account email" />);
    const input = screen.getByLabelText('Email');
    expect(input.props['aria-invalid']).toBeUndefined();
    expect(input.props['aria-describedby']).toBeUndefined();
    expect(input.props.accessibilityHint).toBe('Your account email');
  });

  it('marks the input invalid and reads the error as part of the hint (native)', async () => {
    await wrap(<TextField label="Email" hint="Your account email" error="Enter your email." />);
    const input = screen.getByLabelText('Email');
    expect(input.props['aria-invalid']).toBe(true);
    expect(input.props.accessibilityHint).toBe('Your account email. Enter your email.');
  });

  it('uses the error alone as hint when there is no hint', async () => {
    await wrap(<TextField label="Email" error="Enter your email." />);
    expect(screen.getByLabelText('Email').props.accessibilityHint).toBe('Enter your email.');
  });

  it('links the input to the error node by id (web)', async () => {
    await wrap(<TextField label="Email" error="Enter your email." />);
    const input = screen.getByLabelText('Email');
    const id = input.props['aria-describedby'] as string;
    expect(id).toBeTruthy();
    expect(input.props['aria-errormessage']).toBe(id);
    expect(screen.getByRole('alert').props.nativeID).toBe(id);
  });
});
