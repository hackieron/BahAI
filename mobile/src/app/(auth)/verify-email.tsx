import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';

import { VerifyEmailScreen } from '@/features/auth/screens/VerifyEmailScreen';

/** Signed-out variant: reached right after register, so a code was just sent. */
export default function VerifyAfterRegister() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  return (
    <VerifyEmailScreen
      email={typeof params.email === 'string' ? params.email : undefined}
      justSent
      onUseDifferentAccount={() => router.dismissTo('/welcome')}
      onForgotPassword={(email) => router.push({ pathname: '/forgot-password', params: email ? { email } : {} })}
    />
  );
}
