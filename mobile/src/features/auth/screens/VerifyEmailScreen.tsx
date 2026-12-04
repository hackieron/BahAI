import React, { useEffect, useState } from 'react';

import { Button } from '@/components/Button';
import { AppText } from '@/components/AppText';
import { FormMessage } from '@/components/FormMessage';

import { ApiError } from '@/api/client';

import { AuthScreen, Column, EmailField, OfflineNotice, PasswordField } from '../components';
import { useCooldown, useResendCode, useSubmitGuard, useVerifyEmail } from '../hooks';
import { describeError, WRONG_PASSWORD_ON_VERIFY_MESSAGE } from '../messages';
import { pendingPassword } from '../pendingPassword';
import { verifySchema, type VerifyValues } from '../schemas';
import { useServerForm } from '../useServerForm';
import { CodeField } from './CodeField';

const RESEND_COOLDOWN_SECONDS = 60;

type Props = {
  /** Known email (from register or from the signed-in user). Asked for when missing. */
  email?: string;
  /** True right after register: a code was just sent, so resend waits 60 s. */
  justSent: boolean;
  onUseDifferentAccount: () => void;
  /** Opens forgot password with the email prefilled. */
  onForgotPassword: (email: string) => void;
};

export function VerifyEmailScreen({ email, justSent, onUseDifferentAccount, onForgotPassword }: Props) {
  const verify = useVerifyEmail();
  const resend = useResendCode();
  const cooldown = useCooldown(RESEND_COOLDOWN_SECONDS, justSent);
  // True once a code is known to have been sent (register, or a successful resend this session).
  const [codeSent, setCodeSent] = useState(justSent);
  const [notice, setNotice] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  // Password carried from the register form (memory only). Null means the screen must ask for it.
  const [held, setHeld] = useState<string | null>(() => pendingPassword.get(email));
  const [wrongPassword, setWrongPassword] = useState(false);

  // Leaving the flow drops the held password.
  useEffect(() => () => pendingPassword.clear(), []);

  const { form, online, formError, pending, submit } = useServerForm<VerifyValues>({
    schema: verifySchema,
    defaultValues: { email: email ?? '', code: '', password: held ?? '' },
    fields: ['email', 'code', 'password'],
    codeField: 'code',
    action: async (values) => {
      setWrongPassword(false);
      try {
        await verify.mutateAsync(values);
      } catch (e) {
        if (e instanceof ApiError && e.status === 422 && e.code === 'invalid_credentials') {
          // The held password was not the account's: drop it and let the user retype or reset.
          pendingPassword.clear();
          setHeld(null);
          form.setValue('password', '');
          setWrongPassword(true);
          return;
        }
        throw e;
      }
    },
  });
  const { errors } = form.formState;

  const resendGuard = useSubmitGuard(async () => {
    setNotice(null);
    setResendError(null);
    const target = (email ?? form.getValues('email')).trim();
    if (!target) {
      form.setError('email', { type: 'client', message: 'Enter your email.' });
      return;
    }
    try {
      await resend.mutateAsync({ email: target });
      setNotice(
        codeSent
          ? 'We sent a new code. It can take a minute to arrive.'
          : 'We sent you a code. It can take a minute to arrive.',
      );
      setCodeSent(true);
    } catch (e) {
      setResendError(describeError(e));
    }
    cooldown.restart();
  });

  const forgotEmail = (email ?? form.getValues('email')).trim().toLowerCase();

  const baseLabel = codeSent ? 'Resend code' : 'Send code';
  const resendLabel = cooldown.left > 0 ? `${baseLabel} in ${cooldown.left}s` : baseLabel;

  return (
    <AuthScreen eyebrow="Check your email" title="Verify email">
      <OfflineNotice online={online} />
      {codeSent ? (
        email ? (
          <AppText variant="body">
            {`We sent a 6-digit code to ${email}. Enter it below. It works for 15 minutes.`}
          </AppText>
        ) : (
          <AppText variant="body">Enter your email and the 6-digit code we sent you.</AppText>
        )
      ) : (
        <AppText variant="body">
          {email
            ? `Your email ${email} is not verified yet. Send a code to get a new one, or enter a code you already have.`
            : 'Your email is not verified yet. Enter it and send a code, or enter a code you already have.'}
        </AppText>
      )}
      <FormMessage banner message={formError} />
      <FormMessage banner message={wrongPassword ? WRONG_PASSWORD_ON_VERIFY_MESSAGE : null} />
      <FormMessage banner tone="info" message={notice} />
      <FormMessage banner message={resendError} />
      <Column>
        {email ? null : <EmailField control={form.control} name="email" error={errors.email?.message} />}
        <CodeField control={form.control} name="code" error={errors.code?.message} />
        {held === null ? (
          <PasswordField
            control={form.control}
            name="password"
            label="Password"
            hint="The password of this account"
            error={errors.password?.message}
            onSubmitEditing={submit}
          />
        ) : null}
        <Button label="Verify" loading={pending} disabled={!online} onPress={submit} />
        <Button
          label={resendLabel}
          variant="secondary"
          loading={resendGuard.pending}
          disabled={!online || cooldown.left > 0}
          onPress={() => void resendGuard.run()}
        />
        {wrongPassword ? (
          <Button label="Forgot password" variant="secondary" onPress={() => onForgotPassword(forgotEmail)} />
        ) : null}
        <Button label="Use a different account" variant="text" onPress={onUseDifferentAccount} />
      </Column>
    </AuthScreen>
  );
}
