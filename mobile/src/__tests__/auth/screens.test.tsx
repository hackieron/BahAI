import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { onlineManager } from '@tanstack/react-query';
import React from 'react';

import { authApi } from '@/features/auth/api';
import { getGoogleIdToken, isGoogleAvailable } from '@/features/auth/google';
import { pendingPassword } from '@/features/auth/pendingPassword';
import { AccountScreen } from '@/features/auth/screens/AccountScreen';
import { ForgotPasswordScreen } from '@/features/auth/screens/ForgotPasswordScreen';
import { RegisterScreen } from '@/features/auth/screens/RegisterScreen';
import { ResetPasswordScreen } from '@/features/auth/screens/ResetPasswordScreen';
import { SignInScreen } from '@/features/auth/screens/SignInScreen';
import { VerifyEmailScreen } from '@/features/auth/screens/VerifyEmailScreen';
import { WelcomeScreen } from '@/features/auth/screens/WelcomeScreen';

import { apiError, makeUser, renderWithAuth } from '../../test/auth-utils';
import { secureValues } from '../../test/secure-store-mock';
import { routerMock, searchParams } from '../../test/router-mock';

jest.mock('expo-secure-store', () => jest.requireActual('../../test/secure-store-mock').secureStoreMock);
jest.mock('expo-router', () => {
  const m = jest.requireActual('../../test/router-mock');
  return { useRouter: () => m.routerMock, useLocalSearchParams: () => m.searchParams.current };
});
jest.mock('@/features/auth/google', () => ({
  isGoogleAvailable: jest.fn(() => false),
  getGoogleIdToken: jest.fn(),
  googleSignOut: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/auth/api', () => ({
  authApi: {
    register: jest.fn(),
    verifyEmail: jest.fn(),
    resendCode: jest.fn(),
    login: jest.fn(),
    google: jest.fn(),
    forgotPassword: jest.fn(),
    resetPassword: jest.fn(),
    me: jest.fn(),
    logout: jest.fn(),
    linkGoogle: jest.fn(),
    unlinkGoogle: jest.fn(),
  },
}));

const api = authApi as jest.Mocked<typeof authApi>;
const user = makeUser();

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
  jest.clearAllMocks();
  secureValues.clear();
  searchParams.current = {};
  pendingPassword.clear();
  onlineManager.setOnline(true);
  (isGoogleAvailable as jest.Mock).mockReturnValue(false);
});

describe('Sign in', () => {
  it('shows validation messages and does not call the API', async () => {
    await renderWithAuth(<SignInScreen />);
    await press('Sign in');
    expect(await screen.findByText('Enter your email.')).toBeTruthy();
    expect(screen.getByText('Enter your password.')).toBeTruthy();
    expect(api.login).not.toHaveBeenCalled();
  });

  it('signs in and stores the token', async () => {
    api.login.mockResolvedValue({ token: 'tok', user });
    await renderWithAuth(<SignInScreen />);
    await type('Email', 'ada@example.com');
    await type('Password', 'secret123');
    await press('Sign in');
    await waitFor(() => expect(api.login).toHaveBeenCalledWith({ email: 'ada@example.com', password: 'secret123' }));
    expect(await screen.findByText('status:verified')).toBeTruthy();
    expect([...secureValues.values()]).toEqual(['tok']);
  });

  it('invalid_credentials is a form error and does not sign out', async () => {
    api.login.mockRejectedValue(apiError(422, 'invalid_credentials'));
    await renderWithAuth(<SignInScreen />);
    await type('Email', 'ada@example.com');
    await type('Password', 'wrong-pass');
    await press('Sign in');
    expect(await screen.findByText('That email or password is not right.')).toBeTruthy();
    expect(screen.getByText('status:signedOut')).toBeTruthy();
  });

  it('maps server 422 errors to the matching fields', async () => {
    api.login.mockRejectedValue(apiError(422, 'validation_failed', { email: ['The email field is invalid.'] }));
    await renderWithAuth(<SignInScreen />);
    await type('Email', 'ada@example.com');
    await type('Password', 'x');
    await press('Sign in');
    expect(await screen.findByText('The email field is invalid.')).toBeTruthy();
  });

  it.each([
    [429, 'too_many_requests', 'Too many tries. Wait a minute and try again.'],
    [503, 'service_unavailable', 'Something went wrong on our side. Please try again in a moment.'],
    [500, 'server_error', 'Something went wrong on our side. Please try again in a moment.'],
    [0, 'network_error', "Can't reach BahAI. Check your connection and try again."],
  ])('shows a friendly message for %i', async (status, code, text) => {
    api.login.mockRejectedValue(apiError(status, code));
    await renderWithAuth(<SignInScreen />);
    await type('Email', 'ada@example.com');
    await type('Password', 'secret123');
    await press('Sign in');
    expect(await screen.findByText(text)).toBeTruthy();
  });

  it('blocks a double submit', async () => {
    let resolve!: (v: { token: string; user: typeof user }) => void;
    api.login.mockReturnValue(new Promise((r) => (resolve = r)));
    await renderWithAuth(<SignInScreen />);
    await type('Email', 'ada@example.com');
    await type('Password', 'secret123');
    const button = screen.getByRole('button', { name: 'Sign in' });
    await fireEvent.press(button);
    await fireEvent.press(button);
    await waitFor(() => expect(api.login).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Sign in' }).props.accessibilityState).toEqual(
      expect.objectContaining({ busy: true, disabled: true }),
    );
    await act(async () => resolve({ token: 't', user }));
  });

  it('offline: shows a notice and disables submit', async () => {
    await renderWithAuth(<SignInScreen />);
    await act(async () => onlineManager.setOnline(false));
    expect(screen.getByText(/You're offline/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign in' }).props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
    await press('Sign in');
    expect(api.login).not.toHaveBeenCalled();
  });

  it('has a forgot password link', async () => {
    await renderWithAuth(<SignInScreen />);
    await press('Forgot password?');
    expect(routerMock.push).toHaveBeenCalledWith({ pathname: '/forgot-password' });
  });
});

describe('Create account', () => {
  it('validates name, email and password lengths', async () => {
    await renderWithAuth(<RegisterScreen />);
    await type('Email', 'nope');
    await type('Password', 'short');
    await press('Create account');
    expect(await screen.findByText('Enter your name.')).toBeTruthy();
    expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
    expect(screen.getByText('Use at least 8 characters.')).toBeTruthy();
    expect(api.register).not.toHaveBeenCalled();
  });

  it('on 202 goes to Verify with the email prefilled and stores no token', async () => {
    api.register.mockResolvedValue({ status: 'accepted' });
    await renderWithAuth(<RegisterScreen />);
    await type('Name', 'Ada Lovelace');
    await type('Email', '  Ada@Example.com ');
    await type('Password', 'secret123');
    await press('Create account');
    await waitFor(() =>
      expect(routerMock.push).toHaveBeenCalledWith({
        pathname: '/verify-email',
        params: { email: 'ada@example.com' },
      }),
    );
    expect(api.register).toHaveBeenCalledWith({ name: 'Ada Lovelace', email: 'Ada@Example.com', password: 'secret123' });
    expect(secureValues.size).toBe(0);
    expect(screen.getByText('status:signedOut')).toBeTruthy();
    // The password is carried in memory only, never in the route params.
    expect(JSON.stringify(routerMock.push.mock.calls)).not.toContain('secret123');
    expect(pendingPassword.get('ada@example.com')).toBe('secret123');
  });

  it('maps server field errors', async () => {
    api.register.mockRejectedValue(apiError(422, 'validation_failed', { password: ['Too weak.'] }));
    await renderWithAuth(<RegisterScreen />);
    await type('Name', 'Ada');
    await type('Email', 'ada@example.com');
    await type('Password', 'secret123');
    await press('Create account');
    expect(await screen.findByText('Too weak.')).toBeTruthy();
    expect(routerMock.push).not.toHaveBeenCalled();
  });

  it('toggles password visibility', async () => {
    await renderWithAuth(<RegisterScreen />);
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
    await press('Show password');
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);
  });
});

describe('Verify email', () => {
  const renderVerify = (props: Partial<React.ComponentProps<typeof VerifyEmailScreen>> = {}) =>
    renderWithAuth(
      <VerifyEmailScreen
        email="ada@example.com"
        justSent
        onUseDifferentAccount={jest.fn()}
        onForgotPassword={jest.fn()}
        {...props}
      />,
    );

  it('success stores the token and signs in', async () => {
    api.verifyEmail.mockResolvedValue({ token: 'verified-token', user });
    await renderVerify();
    await type('Password', 'secret123');
    await type('6-digit code', '123456');
    await press('Verify');
    await waitFor(() =>
      expect(api.verifyEmail).toHaveBeenCalledWith({ email: 'ada@example.com', code: '123456', password: 'secret123' }),
    );
    expect(await screen.findByText('status:verified')).toBeTruthy();
    expect([...secureValues.values()]).toEqual(['verified-token']);
  });

  it('code field strips non digits, caps at 6 and offers one-time-code autofill', async () => {
    await renderVerify();
    const field = screen.getByLabelText('6-digit code');
    expect(field.props.autoComplete).toBe('one-time-code');
    expect(field.props.textContentType).toBe('oneTimeCode');
    expect(field.props.keyboardType).toBe('number-pad');
    await type('6-digit code', '12a3 4567');
    expect(screen.getByLabelText('6-digit code').props.value).toBe('123456');
  });

  it('validates the code format client side', async () => {
    await renderVerify();
    await type('Password', 'secret123');
    await type('6-digit code', '123');
    await press('Verify');
    expect(await screen.findByText('Enter the 6-digit code from your email.')).toBeTruthy();
    expect(api.verifyEmail).not.toHaveBeenCalled();
  });

  it('invalid_code shows a friendly message on the code field', async () => {
    api.verifyEmail.mockRejectedValue(apiError(422, 'invalid_code'));
    await renderVerify();
    await type('Password', 'secret123');
    await type('6-digit code', '000000');
    await press('Verify');
    expect(await screen.findByText('That code is wrong or has expired. Check it, or ask for a new one.')).toBeTruthy();
    expect(screen.getByText('status:signedOut')).toBeTruthy();
  });

  it('resend has a 60 second cooldown after the first code', async () => {
    jest.useFakeTimers();
    try {
      api.resendCode.mockResolvedValue({ status: 'accepted' });
      await renderVerify();
      const resend = () => screen.getByRole('button', { name: /Resend code/ });
      expect(resend().props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
      expect(screen.getByText('Resend code in 60s')).toBeTruthy();

      await act(async () => {
        jest.advanceTimersByTime(30_000);
      });
      expect(screen.getByText('Resend code in 30s')).toBeTruthy();

      await act(async () => {
        jest.advanceTimersByTime(30_000);
      });
      expect(screen.getByRole('button', { name: 'Resend code' }).props.accessibilityState).toEqual(
        expect.objectContaining({ disabled: false }),
      );

      await fireEvent.press(screen.getByRole('button', { name: 'Resend code' }));
      await waitFor(() => expect(api.resendCode).toHaveBeenCalledWith({ email: 'ada@example.com' }));
      expect(await screen.findByText(/We sent a new code/)).toBeTruthy();
      expect(screen.getByText('Resend code in 60s')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('"Use a different account" calls the handler', async () => {
    const onUse = jest.fn();
    await renderVerify({ onUseDifferentAccount: onUse });
    await press('Use a different account');
    expect(onUse).toHaveBeenCalledTimes(1);
  });

  it('says a code was sent only after register', async () => {
    await renderVerify({ justSent: true });
    expect(screen.getByText(/We sent a 6-digit code to ada@example.com/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Resend code/ })).toBeTruthy();
  });

  it('uses neutral copy and a "Send code" action on a plain sign-in of an unverified account', async () => {
    api.resendCode.mockResolvedValue({ status: 'accepted' });
    await renderVerify({ justSent: false });
    expect(screen.queryByText(/We sent/)).toBeNull();
    expect(screen.getByText(/not verified yet/)).toBeTruthy();
    const send = screen.getByRole('button', { name: 'Send code' });
    expect(send.props.accessibilityState).toEqual(expect.objectContaining({ disabled: false }));

    await fireEvent.press(send);
    await waitFor(() => expect(api.resendCode).toHaveBeenCalledWith({ email: 'ada@example.com' }));
    expect(await screen.findByText(/We sent you a code/)).toBeTruthy();
    expect(screen.getByText(/We sent a 6-digit code to ada@example.com/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Resend code/ })).toBeTruthy();
  });

  it('keeps neutral copy when the send fails', async () => {
    api.resendCode.mockRejectedValue(apiError(429, 'too_many_requests'));
    await renderVerify({ justSent: false });
    await press('Send code');
    await waitFor(() => expect(api.resendCode).toHaveBeenCalled());
    expect(screen.queryByText(/We sent a 6-digit code/)).toBeNull();
  });

  it('exposes the code field error to screen readers', async () => {
    await renderVerify();
    await type('6-digit code', '123');
    await press('Verify');
    await screen.findByText('Enter the 6-digit code from your email.');
    const field = screen.getByLabelText('6-digit code');
    expect(field.props['aria-invalid']).toBe(true);
    expect(field.props.accessibilityHint).toContain('Enter the 6-digit code from your email.');
  });

  describe('password', () => {
    const fillAndVerify = async () => {
      await type('6-digit code', '123456');
      await press('Verify');
    };

    it('sends the password carried from register without asking for it', async () => {
      pendingPassword.set('ada@example.com', 'secret123');
      api.verifyEmail.mockResolvedValue({ token: 'verified-token', user });
      await renderVerify();
      expect(screen.queryByLabelText('Password')).toBeNull();
      await fillAndVerify();
      await waitFor(() =>
        expect(api.verifyEmail).toHaveBeenCalledWith({
          email: 'ada@example.com',
          code: '123456',
          password: 'secret123',
        }),
      );
      expect(JSON.stringify(routerMock.push.mock.calls)).not.toContain('secret123');
      expect(JSON.stringify(searchParams.current)).not.toContain('secret123');
      expect([...secureValues.values()]).not.toContain('secret123');
    });

    it('shows a password field when none is held and requires it', async () => {
      await renderVerify();
      const field = screen.getByLabelText('Password');
      expect(field.props.secureTextEntry).toBe(true);
      expect(field.props.autoComplete).toBe('current-password');
      await fillAndVerify();
      expect(await screen.findByText('Enter your password.')).toBeTruthy();
      expect(api.verifyEmail).not.toHaveBeenCalled();
    });

    it('ignores a held password typed for another email', async () => {
      pendingPassword.set('someone@example.com', 'secret123');
      await renderVerify();
      expect(screen.getByLabelText('Password')).toBeTruthy();
    });

    it('invalid_credentials explains, offers Forgot password with the email, and shows the field', async () => {
      pendingPassword.set('ada@example.com', 'wrong-pass');
      const onForgot = jest.fn();
      api.verifyEmail.mockRejectedValue(apiError(422, 'invalid_credentials'));
      await renderVerify({ onForgotPassword: onForgot });
      await fillAndVerify();
      expect(await screen.findByText('This email already has an account with a different password.')).toBeTruthy();
      expect(screen.getByLabelText('Password')).toBeTruthy();
      expect(pendingPassword.get('ada@example.com')).toBeNull();
      await press('Forgot password');
      expect(onForgot).toHaveBeenCalledWith('ada@example.com');
      expect(screen.getByText('status:signedOut')).toBeTruthy();
    });

    it('lets the user retype the password after invalid_credentials', async () => {
      pendingPassword.set('ada@example.com', 'wrong-pass');
      api.verifyEmail.mockRejectedValueOnce(apiError(422, 'invalid_credentials'));
      api.verifyEmail.mockResolvedValueOnce({ token: 'verified-token', user });
      await renderVerify();
      await fillAndVerify();
      await screen.findByText('This email already has an account with a different password.');
      await type('Password', 'right-pass');
      await press('Verify');
      await waitFor(() =>
        expect(api.verifyEmail).toHaveBeenLastCalledWith({
          email: 'ada@example.com',
          code: '123456',
          password: 'right-pass',
        }),
      );
      expect(await screen.findByText('status:verified')).toBeTruthy();
    });

    it('maps a 422 password field error to the field', async () => {
      api.verifyEmail.mockRejectedValue(apiError(422, 'validation_failed', { password: ['Bad password.'] }));
      await renderVerify();
      await type('Password', 'x');
      await fillAndVerify();
      expect(await screen.findByText('Bad password.')).toBeTruthy();
    });

    it('clears the held password after a successful verify', async () => {
      pendingPassword.set('ada@example.com', 'secret123');
      api.verifyEmail.mockResolvedValue({ token: 'verified-token', user });
      await renderVerify();
      await fillAndVerify();
      await screen.findByText('status:verified');
      expect(pendingPassword.get('ada@example.com')).toBeNull();
    });

    it('clears the held password when the screen closes', async () => {
      pendingPassword.set('ada@example.com', 'secret123');
      const view = await renderVerify();
      await view.unmount();
      expect(pendingPassword.get('ada@example.com')).toBeNull();
    });
  });

  it('asks for the email when none is known', async () => {
    await renderVerify({ email: undefined });
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });
});

describe('Forgot and reset password', () => {
  it('forgot goes to reset with the email', async () => {
    api.forgotPassword.mockResolvedValue({ status: 'accepted' });
    await renderWithAuth(<ForgotPasswordScreen />);
    await type('Email', 'Ada@Example.com');
    await press('Send code');
    await waitFor(() =>
      expect(routerMock.push).toHaveBeenCalledWith({
        pathname: '/reset-password',
        params: { email: 'ada@example.com' },
      }),
    );
  });

  it('reset sets a new password and signs in with the returned token', async () => {
    searchParams.current = { email: 'ada@example.com' };
    api.resetPassword.mockResolvedValue({ token: 'reset-token', user });
    await renderWithAuth(<ResetPasswordScreen />);
    await type('6-digit code', '654321');
    await type('New password', 'brand-new-pass');
    await press('Set new password');
    await waitFor(() =>
      expect(api.resetPassword).toHaveBeenCalledWith({
        email: 'ada@example.com',
        code: '654321',
        password: 'brand-new-pass',
      }),
    );
    expect(await screen.findByText('status:verified')).toBeTruthy();
    expect([...secureValues.values()]).toEqual(['reset-token']);
  });

  it('reset with a bad code shows the code error', async () => {
    searchParams.current = { email: 'ada@example.com' };
    api.resetPassword.mockRejectedValue(apiError(422, 'invalid_code'));
    await renderWithAuth(<ResetPasswordScreen />);
    await type('6-digit code', '111111');
    await type('New password', 'brand-new-pass');
    await press('Set new password');
    expect(await screen.findByText(/That code is wrong or has expired/)).toBeTruthy();
  });
});

describe('Welcome and Google', () => {
  it('hides the Google button when Google is not configured', async () => {
    await renderWithAuth(<WelcomeScreen />);
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeTruthy();
  });

  it('the door and the Sign in button both open Sign in', async () => {
    await renderWithAuth(<WelcomeScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Front door' }));
    await press('Sign in');
    expect(routerMock.push).toHaveBeenCalledTimes(2);
    expect(routerMock.push).toHaveBeenCalledWith('/sign-in');
  });

  it('shows the Google button when configured and signs in with the ID token', async () => {
    (isGoogleAvailable as jest.Mock).mockReturnValue(true);
    (getGoogleIdToken as jest.Mock).mockResolvedValue('google-id-token');
    api.google.mockResolvedValue({ token: 'g-token', user });
    await renderWithAuth(<WelcomeScreen />);
    await press('Continue with Google');
    await waitFor(() => expect(api.google).toHaveBeenCalledWith('google-id-token'));
    expect(await screen.findByText('status:verified')).toBeTruthy();
  });

  it('cancelling Google does nothing and shows no error', async () => {
    (isGoogleAvailable as jest.Mock).mockReturnValue(true);
    (getGoogleIdToken as jest.Mock).mockResolvedValue(null);
    await renderWithAuth(<WelcomeScreen />);
    await press('Continue with Google');
    await waitFor(() => expect(getGoogleIdToken).toHaveBeenCalled());
    expect(api.google).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('409 account_exists shows the plan message', async () => {
    (isGoogleAvailable as jest.Mock).mockReturnValue(true);
    (getGoogleIdToken as jest.Mock).mockResolvedValue('google-id-token');
    api.google.mockRejectedValue(apiError(409, 'account_exists'));
    await renderWithAuth(<WelcomeScreen />);
    await press('Continue with Google');
    expect(
      await screen.findByText(
        'This email already has an account. Sign in with your password, then link Google in Account.',
      ),
    ).toBeTruthy();
  });
});

describe('Account', () => {
  async function renderAccount(u = user) {
    secureValues.set('bahai.auth.token', 'stored');
    api.me.mockResolvedValue(u);
    const result = await renderWithAuth(<AccountScreen />);
    await screen.findByText('status:verified');
    return result;
  }

  it('shows name, email and Google status, and signs out', async () => {
    api.logout.mockResolvedValue(undefined);
    await renderAccount();
    expect(await screen.findByLabelText('Name: Ada Lovelace')).toBeTruthy();
    expect(screen.getByLabelText('Email: ada@example.com')).toBeTruthy();
    expect(screen.getByLabelText('Google: Not linked')).toBeTruthy();
    await press('Sign out');
    expect(await screen.findByText('status:signedOut')).toBeTruthy();
    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(secureValues.size).toBe(0);
  });

  it('hides Link Google when Google is unavailable', async () => {
    await renderAccount();
    expect(screen.queryByRole('button', { name: 'Link Google' })).toBeNull();
  });

  it('asks for the password before linking when the account has one', async () => {
    (isGoogleAvailable as jest.Mock).mockReturnValue(true);
    (getGoogleIdToken as jest.Mock).mockResolvedValue('google-id-token');
    api.linkGoogle.mockResolvedValue({ ...user, google_linked: true });
    await renderAccount();
    await press('Link Google');
    expect(await screen.findByText('Enter your password.')).toBeTruthy();
    expect(api.linkGoogle).not.toHaveBeenCalled();

    await type('Password', 'secret123');
    await press('Link Google');
    await waitFor(() =>
      expect(api.linkGoogle).toHaveBeenCalledWith({ id_token: 'google-id-token', password: 'secret123' }),
    );
    expect(await screen.findByLabelText('Google: Linked')).toBeTruthy();
  });

  it('wrong password on link is shown on the password field', async () => {
    (isGoogleAvailable as jest.Mock).mockReturnValue(true);
    (getGoogleIdToken as jest.Mock).mockResolvedValue('google-id-token');
    api.linkGoogle.mockRejectedValue(apiError(422, 'invalid_credentials'));
    await renderAccount();
    await type('Password', 'nope-nope');
    await press('Link Google');
    expect(await screen.findByText('That email or password is not right.')).toBeTruthy();
  });

  it('unlink shows cannot_unlink and success states', async () => {
    api.unlinkGoogle.mockRejectedValueOnce(apiError(409, 'cannot_unlink'));
    await renderAccount(makeUser({ google_linked: true, has_password: false }));
    await press('Unlink Google');
    expect(await screen.findByText(/You can't unlink Google because this account has no password/)).toBeTruthy();

    api.unlinkGoogle.mockResolvedValueOnce(makeUser({ google_linked: false }));
    await press('Unlink Google');
    expect(await screen.findByLabelText('Google: Not linked')).toBeTruthy();
  });
});
