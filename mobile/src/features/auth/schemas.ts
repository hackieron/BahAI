import { z } from 'zod';

// Mirrors the server rules in docs/api-contract.md (Phase 1).
const email = z
  .string()
  .trim()
  .min(1, 'Enter your email.')
  .max(255, 'Email is too long.')
  .pipe(z.email('Enter a valid email address.'));

const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use at most 72 characters.');

const code = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code from your email.');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.').max(1000, 'Password is too long.'),
});

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(80, 'Name is too long (80 characters at most).'),
  email,
  password: newPassword,
});

export const verifySchema = z.object({
  email,
  code,
  password: z.string().min(1, 'Enter your password.').max(1000, 'Password is too long.'),
});

export const forgotSchema = z.object({ email });

export const resetSchema = z.object({ email, code, password: newPassword });

export const linkPasswordSchema = z.object({
  password: z.string().min(1, 'Enter your password.').max(1000, 'Password is too long.'),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type VerifyValues = z.infer<typeof verifySchema>;
export type ForgotValues = z.infer<typeof forgotSchema>;
export type ResetValues = z.infer<typeof resetSchema>;
export type LinkPasswordValues = z.infer<typeof linkPasswordSchema>;
