import { useRouter } from 'expo-router';
import React from 'react';
import { Controller } from 'react-hook-form';

import { Button } from '@/components/Button';
import { FormMessage } from '@/components/FormMessage';
import { TextField } from '@/components/TextField';

import { AuthIntro, AuthScreen, AuthSwitch, BackLink, Column, EmailField, OfflineNotice, PasswordField } from '../components';
import { useRegister } from '../hooks';
import { pendingPassword } from '../pendingPassword';
import { registerSchema, type RegisterValues } from '../schemas';
import { useServerForm } from '../useServerForm';

export function RegisterScreen() {
  const router = useRouter();
  const register = useRegister();
  const { form, online, formError, pending, submit } = useServerForm<RegisterValues>({
    schema: registerSchema,
    defaultValues: { name: '', email: '', password: '' },
    fields: ['name', 'email', 'password'],
    action: async (values) => {
      await register.mutateAsync(values);
      // Carried to the verify screen in memory only (never in route params).
      pendingPassword.set(values.email, values.password);
      // 202 for new and existing emails alike: always continue to the code screen.
      router.push({ pathname: '/verify-email', params: { email: values.email.trim().toLowerCase() } });
    },
  });
  const { errors } = form.formState;

  return (
    <AuthScreen
      eyebrow="Let's get you in"
      title="Create account"
    >
      <BackLink />
      <AuthIntro>One account for chores, bills and groceries. We'll email you a code to confirm it.</AuthIntro>
      <OfflineNotice online={online} />
      <FormMessage banner message={formError} />
      <Column>
        <Controller
          control={form.control}
          name="name"
          render={({ field }) => (
            <TextField
              label="Name"
              hint="What your household calls you"
              error={errors.name?.message}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              autoComplete="name"
              textContentType="name"
              autoCapitalize="words"
              returnKeyType="next"
            />
          )}
        />
        <EmailField control={form.control} name="email" error={errors.email?.message} />
        <PasswordField
          control={form.control}
          name="password"
          label="Password"
          hint="8 to 72 characters"
          isNew
          error={errors.password?.message}
          onSubmitEditing={submit}
        />
        <Button label="Create account" loading={pending} disabled={!online} onPress={submit} />
      </Column>
      <AuthSwitch prompt="Already have an account?" label="Sign in instead" href="/sign-in" />
    </AuthScreen>
  );
}
