import { Platform } from 'react-native';

import { apiRequest } from '@/api/client';
import type { Accepted, AuthToken, User } from '@/api/types';

const deviceName = Platform.OS;

function guessTimezone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export const authApi = {
  register: (v: { name: string; email: string; password: string }) =>
    apiRequest<Accepted>('/auth/register', {
      method: 'POST',
      auth: false,
      body: { ...v, timezone: guessTimezone() },
    }),
  verifyEmail: (v: { email: string; code: string; password: string }) =>
    apiRequest<AuthToken>('/auth/email/verify', { method: 'POST', auth: false, body: v }),
  resendCode: (v: { email: string }) =>
    apiRequest<Accepted>('/auth/email/verification-notification', { method: 'POST', auth: false, body: v }),
  login: (v: { email: string; password: string }) =>
    apiRequest<AuthToken>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { ...v, device_name: deviceName },
    }),
  google: (idToken: string) =>
    apiRequest<AuthToken>('/auth/google', {
      method: 'POST',
      auth: false,
      body: { id_token: idToken, device_name: deviceName },
    }),
  forgotPassword: (v: { email: string }) =>
    apiRequest<Accepted>('/auth/forgot-password', { method: 'POST', auth: false, body: v }),
  resetPassword: (v: { email: string; code: string; password: string }) =>
    apiRequest<AuthToken>('/auth/reset-password', { method: 'POST', auth: false, body: v }),
  me: () => apiRequest<User>('/auth/me'),
  logout: () => apiRequest<void>('/auth/logout', { method: 'POST' }),
  linkGoogle: (v: { id_token: string; password?: string }) =>
    apiRequest<User>('/auth/google/link', { method: 'POST', body: v }),
  unlinkGoogle: () => apiRequest<User>('/auth/google/link', { method: 'DELETE' }),
};
