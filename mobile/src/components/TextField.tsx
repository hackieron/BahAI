import React, { forwardRef, useId } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { minTouch, useTheme } from '@/theme';

import { AppText } from './AppText';
import { FormMessage } from './FormMessage';

type Props = Omit<TextInputProps, 'style' | 'accessibilityLabel'> & {
  label: string;
  error?: string;
  hint?: string;
  /** Element at the right edge, e.g. a show/hide button. Must be 44pt tall at least. */
  accessory?: React.ReactNode;
};

export const TextField = forwardRef<React.ComponentRef<typeof TextInput>, Props>(function TextField(
  { label, error, hint, accessory, ...input },
  ref,
) {
  const { colors, radius, spacing, fonts, fontScale } = useTheme();
  const errorId = `${useId()}-error`;
  const invalid = Boolean(error);
  // Native has no aria-describedby, so the message is appended to the hint a screen reader reads on focus.
  const hintText = invalid ? [hint, error].filter(Boolean).join('. ') : hint;
  return (
    <View style={{ gap: spacing[1] }}>
      <AppText variant="footnote" weight={700}>
        {label}
      </AppText>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: minTouch + 6,
          borderRadius: radius.control,
          borderWidth: 1.5,
          borderColor: error ? colors.danger : colors.line,
          backgroundColor: colors.surfaceSunk,
          paddingLeft: spacing[3],
        }}
      >
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={hintText}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          aria-errormessage={invalid ? errorId : undefined}
          placeholderTextColor={colors.inkFaint}
          {...input}
          style={{
            flex: 1,
            minHeight: minTouch,
            color: colors.ink,
            fontFamily: fonts.text[500],
            fontSize: fontScale.callout,
            paddingVertical: spacing[2],
          }}
        />
        {accessory}
      </View>
      <FormMessage message={error} nativeID={errorId} />
    </View>
  );
});
