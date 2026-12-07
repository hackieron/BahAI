import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';

import { AppText } from '@/components/AppText';
import { ClayPressable } from '@/components/ClayPressable';
import { ClaySurface } from '@/components/ClaySurface';
import { FormMessage } from '@/components/FormMessage';
import { SceneScreen } from '@/components/SceneScreen';
import { TextField } from '@/components/TextField';
import { clay, minTouch, useTheme } from '@/theme';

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
            <ClayPressable
              accessibilityRole="button"
              accessibilityLabel={shown ? 'Hide password' : 'Show password'}
              onPress={() => setShown((s) => !s)}
              strength={clay.linkStrength}
              style={{ minHeight: minTouch, minWidth: minTouch }}
              contentStyle={{
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: spacing[2],
              }}
            >
              <AppText variant="footnote" weight={700} style={{ color: colors.primary }}>
                {shown ? 'Hide' : 'Show'}
              </AppText>
            </ClayPressable>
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
    <ClayPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      strength={clay.linkStrength}
      style={{ minHeight: minTouch, alignSelf: 'flex-start' }}
      contentStyle={{ justifyContent: 'center' }}
    >
      <AppText variant="callout" weight={700} style={{ color: colors.primary }}>
        {`‹ ${label}`}
      </AppText>
    </ClayPressable>
  );
}

export function Column({ children, gap = 3 }: { children: React.ReactNode; gap?: 1 | 2 | 3 | 4 | 5 }) {
  const { spacing } = useTheme();
  return <View style={{ gap: spacing[gap] }}>{children}</View>;
}

/** Round clay button at the top right of the Home scene that opens Account. */
export function AccountButton() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const initial = user?.name.trim().charAt(0).toUpperCase() || '?';
  const size = { width: minTouch, height: minTouch, borderRadius: minTouch / 2 };

  return (
    <ClayPressable
      accessibilityRole="button"
      accessibilityLabel="Account"
      accessibilityHint="Opens your account settings"
      onPress={() => router.push('/account')}
      dented
      style={size}
    >
      {(press) => (
        <ClaySurface
          radius={size.borderRadius}
          fill={colors.surface}
          press={press}
          style={[size, { alignItems: 'center', justifyContent: 'center' }]}
        >
          <AppText variant="callout" weight={700} style={{ color: colors.primary }}>
            {initial}
          </AppText>
        </ClaySurface>
      )}
    </ClayPressable>
  );
}

/** One muted line under the scene title that says what this screen is for. */
export function AuthIntro({ children }: { children: string }) {
  return (
    <AppText variant="body" muted>
      {children}
    </AppText>
  );
}

/** Footer that swaps between sign in and create account: "New here? Create an account". */
export function AuthSwitch({ prompt, label, href }: { prompt: string; label: string; href: '/sign-in' | '/register' }) {
  const router = useRouter();
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        columnGap: spacing[1],
        marginTop: spacing[2],
        paddingVertical: spacing[1],
        paddingHorizontal: spacing[3],
        borderRadius: radius.card,
        backgroundColor: colors.surfaceSunk,
      }}
    >
      <AppText variant="footnote" muted>
        {prompt}
      </AppText>
      <ClayPressable
        accessibilityRole="link"
        accessibilityLabel={label}
        onPress={() => router.replace(href)}
        strength={clay.linkStrength}
        style={{ minHeight: minTouch }}
        contentStyle={{ justifyContent: 'center' }}
      >
        <AppText variant="footnote" weight={800} style={{ color: colors.primary }}>
          {label}
        </AppText>
      </ClayPressable>
    </View>
  );
}
