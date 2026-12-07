import React from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';

import { TextField } from '@/components/TextField';

/** One input for the 6-digit code: works with SMS/email autofill and screen readers. */
export function CodeField<V extends FieldValues>({
  control,
  name,
  error,
}: {
  control: Control<V>;
  name: Path<V>;
  error?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <TextField
          label="6-digit code"
          hint="Enter the code we emailed you"
          error={error}
          value={field.value as string}
          onChangeText={(text) => field.onChange(text.replace(/\D/g, '').slice(0, 6))}
          onBlur={field.onBlur}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={6}
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          autoCorrect={false}
          returnKeyType="go"
        />
      )}
    />
  );
}
