import { useRouter } from 'expo-router';
import React from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import { VerifyEmailScreen } from '@/features/auth/screens/VerifyEmailScreen';

/** Signed-in but unverified: the email comes from `GET /auth/me`. */
export default function VerifyWithToken() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  return (
    <VerifyEmailScreen
      email={user?.email}
      justSent={false}
      onUseDifferentAccount={() => void signOut()}
      // Forgot password lives in the signed-out stack, so sign out first, then open it.
      onForgotPassword={(email) => {
        void signOut().then(() => router.push({ pathname: '/forgot-password', params: { email } }));
      }}
    />
  );
}
