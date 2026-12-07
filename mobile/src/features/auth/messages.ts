import { ApiError } from '@/api/client';

export const OFFLINE_MESSAGE = "You're offline. Connect to the internet to continue.";
export const ACCOUNT_EXISTS_MESSAGE =
  'This email already has an account. Sign in with your password, then link Google in Account.';

export const WRONG_PASSWORD_ON_VERIFY_MESSAGE = 'This email already has an account with a different password.';

const BY_CODE: Record<string, string> = {
  invalid_credentials: 'That email or password is not right.',
  invalid_code: 'That code is wrong or has expired. Check it, or ask for a new one.',
  invalid_google_token: "Google sign-in didn't work. Please try again.",
  account_exists: ACCOUNT_EXISTS_MESSAGE,
  google_already_linked: 'This Google account is already linked to a BahAI account.',
  cannot_unlink:
    "You can't unlink Google because this account has no password. Use Forgot password to set one first.",
  email_unverified: 'Please verify your email first.',
};

/** Friendly text for any error from the API client. Never includes server internals. */
export function describeError(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';
  if (error.isNetwork) return "Can't reach BahAI. Check your connection and try again.";
  if (error.status === 429) return 'Too many tries. Wait a minute and try again.';
  if (error.status >= 500) return 'Something went wrong on our side. Please try again in a moment.';
  const mapped = BY_CODE[error.code];
  if (mapped) return mapped;
  if (error.status === 422) return 'Please check the highlighted fields.';
  return 'Something went wrong. Please try again.';
}

/**
 * Maps a 422 `errors` object onto form fields. Returns the message for fields the form does not have
 * (shown as a form-level error), or the friendly message when there are no field errors.
 */
export function applyServerError<F extends string>(
  error: unknown,
  fields: readonly F[],
  setFieldError: (field: F, message: string) => void,
  codeField?: F,
): string | null {
  if (!(error instanceof ApiError)) return describeError(error);
  if (error.status === 422 && (error.code === 'invalid_code' || error.code === 'invalid_credentials') && codeField) {
    setFieldError(codeField, describeError(error));
    return null;
  }
  if (error.status === 422 && error.code === 'validation_failed') {
    let mapped = false;
    for (const field of fields) {
      const first = error.errors[field]?.[0];
      if (first) {
        setFieldError(field, first);
        mapped = true;
      }
    }
    return mapped ? null : describeError(error);
  }
  return describeError(error);
}
