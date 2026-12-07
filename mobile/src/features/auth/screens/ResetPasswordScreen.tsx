import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormMessage } from '@/components/FormMessage';

import { AuthScreen, BackLink, Column, EmailField, OfflineNotice, PasswordField } from '../components';
import { useResetPassword } from '../hooks';
import { resetSchema, type ResetValues } from '../schemas';
import { useServerForm } from '../useServerForm';
import { CodeField } from './CodeField';

export function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const email = typeof params.email === 'string' ? params.email : undefined;
  const reset = useResetPassword();
  const { form, online, formError, pending, submit } = useServerForm<ResetValues>({
    schema: resetSchema,
    defaultValues: { email: email ?? '', code: '', password: '' },
    fields: ['email', 'code', 'password'],
    codeField: 'code',
    action: (values) => reset.mutateAsync(values),
  });
  const { errors } = form.formState;

  return (
    <AuthScreen eyebrow="Almost there" title="Reset password">
      <BackLink />
      <OfflineNotice online={online} />
      <AppText variant="body">
        {email
          ? `If ${email} has an account, we sent a 6-digit code. Enter it with a new password.`
          : 'Enter your email, the 6-digit code we sent, and a new password.'}
      </AppText>
      <FormMessage banner message={formError} />
      <Column>
        {email ? null : <EmailField control={form.control} name="email" error={errors.email?.message} />}
        <CodeField control={form.control} name="code" error={errors.code?.message} />
        <PasswordField
          control={form.control}
          name="password"
          label="New password"
          hint="8 to 72 characters"
          isNew
          error={errors.password?.message}
          onSubmitEditing={submit}
        />
        <Button label="Set new password" loading={pending} disabled={!online} onPress={submit} />
      </Column>
    </AuthScreen>
  );
}
