import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';

import { AppText } from '@/components/AppText';
import { FormMessage } from '@/components/FormMessage';
import { SceneScreen } from '@/components/SceneScreen';
import { TextField } from '@/components/TextField';
import { minTouch, useTheme } from '@/theme';

import { useAuth } from './AuthProvider';
import { OFFLINE_MESSAGE } from './messages';

/** Scene header + cream sheet used by every auth screen. */
export function AuthScreen({
  title,
  eyebrow,
  sceneObjects,
  children,
}: {
  title: string;
  eyebrow?: string;
  sceneObjects?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { spacing } = useTheme();
  return (
    <SceneScreen title={title} eyebrow={eyebrow} sceneObjects={sceneObjects} bottomInset={spacing[7]}>
      {children}
    </SceneScreen>
  );
}

export function OfflineNotice({ online }: { online: boolean }) {
  return online ? null : <FormMessage banner tone="info" message={OFFLINE_MESSAGE} />;
}

type FieldProps<V extends FieldValues> = {
  control: Control<V>;
  name: Path<V>;
  label: string;
  error?: string;
  hint?: string;
};

export function EmailField<V extends FieldValues>({
  control,
  name,
  label = 'Email',
  error,
}: Omit<FieldProps<V>, 'label'> & { label?: string }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <TextField
          label={label}
          error={error}
          value={field.value as string}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
        />
      )}
    />
  );
}

export function PasswordField<V extends FieldValues>({
  control,
  name,
  label,
  error,
  hint,
  isNew,
  onSubmitEditing,
}: FieldProps<V> & { isNew?: boolean; onSubmitEditing?: () => void }) {
  const { colors, spacing } = useTheme();
  const [shown, setShown] = useState(false);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <TextField
          label={label}
          error={error}
          hint={hint}
          value={field.value as string}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          secureTextEntry={!shown}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          textContentType={isNew ? 'newPassword' : 'password'}
          returnKeyType="go"
          onSubmitEditing={onSubmitEditing}
          accessory={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={shown ? 'Hide password' : 'Show password'}
              onPress={() => setShown((s) => !s)}
              style={{
                minHeight: minTouch,
                minWidth: minTouch,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: spacing[2],
              }}
            >
              <AppText variant="footnote" weight={700} style={{ color: colors.primary }}>
                {shown ? 'Hide' : 'Show'}
              </AppText>
            </Pressable>
          }
        />
      )}
    />
  );
}

/** "‹ Back" text button for screens that are not tab roots. */
export function BackLink({ label = 'Back' }: { label?: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      style={{ minHeight: minTouch, justifyContent: 'center', alignSelf: 'flex-start' }}
    >
      <AppText variant="callout" weight={700} style={{ color: colors.primary }}>
        {`‹ ${label}`}
      </AppText>
    </Pressable>
  );
}

export function Column({ children, gap = 3 }: { children: React.ReactNode; gap?: 1 | 2 | 3 | 4 | 5 }) {
  const { spacing } = useTheme();
  return <View style={{ gap: spacing[gap] }}>{children}</View>;
}

/** Circle button at the top right of the Home scene that opens Account. */
export function AccountButton() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const initial = user?.name.trim().charAt(0).toUpperCase() || '?';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Account"
      accessibilityHint="Opens your account settings"
      onPress={() => router.push('/account')}
      style={{
        width: minTouch,
        height: minTouch,
        borderRadius: minTouch / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surfaceGlass,
        borderWidth: 1.5,
        borderColor: colors.primary,
      }}
    >
      <AppText variant="callout" weight={700} style={{ color: colors.primary }}>
        {initial}
      </AppText>
    </Pressable>
  );
}
