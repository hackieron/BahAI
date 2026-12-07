import React, { useState } from 'react';
import { View } from 'react-native';
import { Controller } from 'react-hook-form';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormMessage } from '@/components/FormMessage';
import { SceneScreen } from '@/components/SceneScreen';
import { TextField } from '@/components/TextField';
import { shadowStyle, useTheme } from '@/theme';

import { useAuth } from '../AuthProvider';
import { BackLink, Column, OfflineNotice } from '../components';
import { isGoogleAvailable } from '../google';
import { useIsOnline, useLinkGoogle, useSubmitGuard, useUnlinkGoogle } from '../hooks';
import { describeError } from '../messages';
import { linkPasswordSchema, type LinkPasswordValues } from '../schemas';
import { useServerForm } from '../useServerForm';

function Row({ label, value }: { label: string; value: string }) {
  const { spacing } = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ gap: spacing[1] / 2 }}>
      <AppText variant="footnote" muted>
        {label}
      </AppText>
      <AppText variant="callout" weight={700}>
        {value}
      </AppText>
    </View>
  );
}

export function AccountScreen() {
  const { user, signOut } = useAuth();
  const { colors, radius, spacing, shadow } = useTheme();
  const online = useIsOnline();
  const unlink = useUnlinkGoogle();
  const link = useLinkGoogle();
  const [unlinkError, setUnlinkError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const unlinkGuard = useSubmitGuard(async () => {
    setUnlinkError(null);
    try {
      await unlink.mutateAsync();
    } catch (e) {
      setUnlinkError(describeError(e));
    }
  });

  const linkForm = useServerForm<LinkPasswordValues>({
    schema: linkPasswordSchema,
    defaultValues: { password: '' },
    fields: ['password'],
    codeField: 'password',
    action: async ({ password }) => {
      await link.mutateAsync(user?.has_password ? password : undefined);
    },
  });

  // Passwordless accounts link without a password prompt: no form validation needed.
  const startLink = useSubmitGuard(async () => {
    setStartError(null);
    try {
      await link.mutateAsync(undefined);
    } catch (e) {
      setStartError(describeError(e));
    }
  });

  if (!user) return null;
  const googleOn = isGoogleAvailable();
  const rootError = startError ?? linkForm.formError;

  const card = [
    shadowStyle(shadow.card),
    { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing[4], gap: spacing[3] },
  ];

  return (
    <SceneScreen eyebrow="Settings" title="Account" bottomInset={spacing[7]}>
      <BackLink label="Home" />
      <OfflineNotice online={online} />
      <View style={card}>
        <Row label="Name" value={user.name} />
        <Row label="Email" value={user.email} />
        <Row label="Google" value={user.google_linked ? 'Linked' : 'Not linked'} />
      </View>

      {user.google_linked ? (
        <Column>
          <FormMessage banner message={unlinkError} />
          <Button
            label="Unlink Google"
            variant="secondary"
            loading={unlinkGuard.pending}
            disabled={!online}
            onPress={() => void unlinkGuard.run()}
          />
        </Column>
      ) : googleOn ? (
        <Column>
          <FormMessage banner message={rootError} />
          {user.has_password ? (
            <>
              <Controller
                control={linkForm.form.control}
                name="password"
                render={({ field }) => (
                  <TextField
                    label="Password"
                    hint="Confirm your password to link Google"
                    error={linkForm.form.formState.errors.password?.message}
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    secureTextEntry
                    autoCapitalize="none"
                    autoComplete="current-password"
                    textContentType="password"
                  />
                )}
              />
              <Button
                label="Link Google"
                variant="secondary"
                loading={linkForm.pending}
                disabled={!online}
                onPress={linkForm.submit}
              />
            </>
          ) : (
            <Button
              label="Link Google"
              variant="secondary"
              loading={startLink.pending}
              disabled={!online}
              onPress={() => void startLink.run()}
            />
          )}
        </Column>
      ) : null}

      <Button
        label="Sign out"
        variant="danger"
        loading={signingOut}
        onPress={() => {
          setSigningOut(true);
          void signOut();
        }}
      />
    </SceneScreen>
  );
}
