import { useRouter } from 'expo-router';
import React from 'react';

import { Button } from '@/components/Button';
import { FormMessage } from '@/components/FormMessage';

import { AuthScreen, BackLink, Column, EmailField, OfflineNotice, PasswordField } from '../components';
import { useLogin } from '../hooks';
import { loginSchema, type LoginValues } from '../schemas';
import { useServerForm } from '../useServerForm';

export function SignInScreen() {
  const router = useRouter();
  const login = useLogin();
  const { form, online, formError, pending, submit } = useServerForm<LoginValues>({
    schema: loginSchema,
    defaultValues: { email: '', password: '' },
    fields: ['email', 'password'],
    action: (values) => login.mutateAsync(values),
  });
  const { errors } = form.formState;

  return (
    <AuthScreen eyebrow="Welcome back" title="Sign in">
      <BackLink />
      <OfflineNotice online={online} />
      <FormMessage banner message={formError} />
      <Column>
        <EmailField control={form.control} name="email" error={errors.email?.message} />
        <PasswordField
          control={form.control}
          name="password"
          label="Password"
          error={errors.password?.message}
          onSubmitEditing={submit}
        />
        <Button
          label="Forgot password?"
          variant="text"
          onPress={() => router.push({ pathname: '/forgot-password' })}
        />
        <Button label="Sign in" loading={pending} disabled={!online} onPress={submit} />
      </Column>
    </AuthScreen>
  );
}
