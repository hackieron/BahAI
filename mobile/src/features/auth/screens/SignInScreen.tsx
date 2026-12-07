import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { FormMessage } from '@/components/FormMessage';
import { Door } from '@/scene/objects/Door';

import { AuthIntro, AuthScreen, AuthSwitch, BackLink, Column, EmailField, OfflineNotice, PasswordField } from '../components';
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
    <AuthScreen
      eyebrow="Welcome back"
      title="Sign in"
      // The front door is a shortcut to the plain "Sign in" button below.
      sceneObjects={<Door pairedControl="Sign in button" onPress={submit} />}
    >
      <BackLink />
      <AuthIntro>The lights are on. Pick up where your household left off.</AuthIntro>
      <OfflineNotice online={online} />
      <FormMessage banner message={formError} />
      <Column>
        <EmailField control={form.control} name="email" error={errors.email?.message} />
        <Column gap={1}>
          <PasswordField
            control={form.control}
            name="password"
            label="Password"
            error={errors.password?.message}
            onSubmitEditing={submit}
          />
          <View style={{ alignSelf: 'flex-end' }}>
            <Button
              label="Forgot password?"
              variant="text"
              onPress={() => router.push({ pathname: '/forgot-password' })}
            />
          </View>
        </Column>
        <Button label="Sign in" loading={pending} disabled={!online} onPress={submit} />
      </Column>
      <AuthSwitch prompt="New here?" label="Create an account" href="/register" />
    </AuthScreen>
  );
}
