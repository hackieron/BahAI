<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Jobs\DiscardAuthMail;
use App\Mail\AccountExistsMail;
use App\Mail\ResetPasswordCodeMail;
use App\Mail\VerifyEmailCodeMail;
use App\Models\EmailCode;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\PersonalAccessToken;

class AuthService
{
    public function __construct(private readonly EmailCodeService $codes) {}

    /**
     * @param  array{name: string, email: string, password: string, timezone?: string|null}  $data
     */
    public function register(array $data): void
    {
        $user = User::where('email', $data['email'])->first();

        if ($user === null) {
            try {
                $user = User::create([
                    'name' => $data['name'],
                    'email' => $data['email'],
                    'password' => $data['password'],
                    'timezone' => $data['timezone'] ?? 'UTC',
                ]);
            } catch (UniqueConstraintViolationException) {
                // Lost a race with a parallel register for the same email: behave as "exists".
                $user = User::where('email', $data['email'])->first();
            }
        } else {
            // Same hash work as the create path (password hash + code hash), so timing does not leak existence.
            Hash::make($data['password']);
            $this->codes->spendIssueTime();
        }

        if ($user === null) {
            DiscardAuthMail::dispatch();

            return;
        }

        if ($user->wasRecentlyCreated) {
            $this->sendVerificationCode($user);
        } else {
            Mail::to($user->email)->queue(new AccountExistsMail($user->name));
        }
    }

    public function resendVerification(string $email): void
    {
        $user = User::where('email', $email)->first();

        if ($user === null || $user->hasVerifiedEmail()) {
            $this->codes->spendIssueTime();
            DiscardAuthMail::dispatch();

            return;
        }

        $this->sendVerificationCode($user);
    }

    /** @return array{token: string, user: User} */
    public function verifyEmail(string $email, string $code, string $password, ?string $deviceName): array
    {
        $user = User::where('email', $email)->first();

        // Every path does exactly two hash checks (code + password), real or dummy, so timing stays level.
        if ($user === null || $user->hasVerifiedEmail()) {
            $this->codes->spendTime();
            DummyHash::check($password);
            throw ApiException::invalidCode();
        }

        // Only a right code lets the password be checked. The password proves the person verifying is the
        // one who registered, so a squatter's password cannot survive the real owner's verification.
        $result = DB::transaction(function () use ($user, $code, $password): string {
            $result = $this->codes->consumeIf(
                $user,
                EmailCode::PURPOSE_VERIFY_EMAIL,
                $code,
                fn () => $user->password !== null && Hash::check($password, $user->password),
            );

            if ($result === EmailCodeService::OK) {
                $user->forceFill(['email_verified_at' => now()])->save();
                $user->tokens()->delete();
            }

            return $result;
        });

        if ($result === EmailCodeService::INVALID) {
            DummyHash::check($password);
            throw ApiException::invalidCode();
        }

        if ($result === EmailCodeService::REJECTED) {
            throw ApiException::invalidCredentials();
        }

        return $this->tokenFor($user->refresh(), $deviceName);
    }

    /** @return array{token: string, user: User} */
    public function login(string $email, string $password, ?string $deviceName): array
    {
        $user = User::where('email', $email)->first();

        // Always run one hash check, so unknown emails and Google-only accounts cost the same time.
        $matches = $user?->password !== null
            ? Hash::check($password, $user->password)
            : DummyHash::check($password);

        if ($user === null || ! $user->hasPassword() || ! $matches) {
            throw ApiException::invalidCredentials();
        }

        return $this->tokenFor($user, $deviceName);
    }

    public function forgotPassword(string $email): void
    {
        $user = User::where('email', $email)->first();

        if ($user === null) {
            $this->codes->spendIssueTime();
            DiscardAuthMail::dispatch();

            return;
        }

        $code = $this->codes->issue($user, EmailCode::PURPOSE_RESET_PASSWORD);
        Mail::to($user->email)->queue(new ResetPasswordCodeMail($user->name, $code));
    }

    /** @return array{token: string, user: User} */
    public function resetPassword(string $email, string $code, string $password, ?string $deviceName): array
    {
        $user = User::where('email', $email)->first();

        if ($user === null) {
            $this->codes->spendTime();
            throw ApiException::invalidCode();
        }

        if (! $this->codes->consume($user, EmailCode::PURPOSE_RESET_PASSWORD, $code)) {
            throw ApiException::invalidCode();
        }

        DB::transaction(function () use ($user, $password): void {
            $user->password = $password;
            // The code proves control of the email, so a squatted unverified account is taken back.
            $user->email_verified_at ??= now();
            $user->save();
            $user->tokens()->delete();
            $this->codes->forget($user, EmailCode::PURPOSE_VERIFY_EMAIL);
        });

        return $this->tokenFor($user->refresh(), $deviceName);
    }

    public function logout(User $user): void
    {
        $token = $user->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }
    }

    /** @return array{token: string, user: User} */
    public function tokenFor(User $user, ?string $deviceName): array
    {
        $minutes = config('sanctum.expiration');
        $token = $user->createToken(
            $deviceName ?: 'mobile',
            ['*'],
            $minutes ? now()->addMinutes((int) $minutes) : null,
        );

        return ['token' => $token->plainTextToken, 'user' => $user];
    }

    private function sendVerificationCode(User $user): void
    {
        $code = $this->codes->issue($user, EmailCode::PURPOSE_VERIFY_EMAIL);
        Mail::to($user->email)->queue(new VerifyEmailCodeMail($user->name, $code));
    }
}
