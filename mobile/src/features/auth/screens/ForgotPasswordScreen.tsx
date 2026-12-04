import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormMessage } from '@/components/FormMessage';

import { AuthScreen, BackLink, Column, EmailField, OfflineNotice } from '../components';
import { useForgotPassword } from '../hooks';
import { forgotSchema, type ForgotValues } from '../schemas';
import { useServerForm } from '../useServerForm';

export function ForgotPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const prefill = typeof params.email === 'string' ? params.email : '';
  const forgot = useForgotPassword();
  const { form, online, formError, pending, submit } = useServerForm<ForgotValues>({
    schema: forgotSchema,
    defaultValues: { email: prefill },
    fields: ['email'],
    action: async (values) => {
      await forgot.mutateAsync(values);
      router.push({ pathname: '/reset-password', params: { email: values.email.trim().toLowerCase() } });
    },
  });

  return (
    <AuthScreen eyebrow="No worries" title="Forgot password">
      <BackLink />
      <OfflineNotice online={online} />
      <AppText variant="body">Enter your email. If there is an account, we will send a 6-digit code.</AppText>
      <FormMessage banner message={formError} />
      <Column>
        <EmailField control={form.control} name="email" error={form.formState.errors.email?.message} />
        <Button label="Send code" loading={pending} disabled={!online} onPress={submit} />
      </Column>
    </AuthScreen>
  );
}
