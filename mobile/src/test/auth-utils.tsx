import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';

import { ApiError } from '@/api/client';
import type { User } from '@/api/types';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { ThemeProvider } from '@/theme';

export const makeUser = (over: Partial<User> = {}): User => ({
  id: '01HX',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  email_verified: true,
  has_password: true,
  google_linked: false,
  avatar_url: null,
  timezone: 'UTC',
  created_at: '2026-12-04T00:00:00Z',
  ...over,
});

export const apiError = (
  status: number,
  code: string,
  errors?: Record<string, string[]>,
  message = 'x',
) => new ApiError({ status, code, message, errors });

function StatusProbe() {
  const { status } = useAuth();
  return <Text>{`status:${status}`}</Text>;
}

export function createClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
}

export async function renderWithAuth(ui: React.ReactNode, client = createClient()) {
  const result = await render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <AuthProvider>
          {ui}
          <StatusProbe />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
  return { ...result, client };
}
