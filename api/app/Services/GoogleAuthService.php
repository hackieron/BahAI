<?php

namespace App\Services;

use App\Exceptions\ApiException;
use App\Models\User;
use App\Services\Google\GoogleIdTokenVerifier;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class GoogleAuthService
{
    public function __construct(
        private readonly GoogleIdTokenVerifier $verifier,
        private readonly AuthService $auth,
    ) {}

    /**
     * Sign in by Google `sub`. Never auto-links to an existing email account.
     *
     * @return array{token: string, user: User, created: bool}
     */
    public function signIn(string $idToken, ?string $deviceName): array
    {
        $identity = $this->verifier->verify($idToken);

        $user = User::where('google_sub', $identity->sub)->first();
        if ($user !== null) {
            return $this->auth->tokenFor($user, $deviceName) + ['created' => false];
        }

        if (User::where('email', $identity->email)->exists()) {
            throw ApiException::accountExists();
        }

        try {
            $user = new User([
                'name' => Str::limit(trim((string) $identity->name) ?: Str::before($identity->email, '@'), 80, ''),
                'email' => $identity->email,
                'timezone' => 'UTC',
            ]);
            $user->forceFill([
                'google_sub' => $identity->sub,
                'avatar_url' => $identity->picture !== null ? Str::limit($identity->picture, 255, '') : null,
                'email_verified_at' => now(),
            ])->save();
        } catch (UniqueConstraintViolationException) {
            throw ApiException::accountExists();
        }

        return $this->auth->tokenFor($user, $deviceName) + ['created' => true];
    }

    public function link(User $user, string $idToken, ?string $password): User
    {
        if ($user->hasPassword() && ($password === null || ! Hash::check($password, $user->password))) {
            throw ApiException::invalidCredentials();
        }

        $identity = $this->verifier->verify($idToken);

        if ($user->hasGoogleLinked() || User::where('google_sub', $identity->sub)->where('id', '!=', $user->id)->exists()) {
            throw ApiException::googleAlreadyLinked();
        }

        try {
            $user->forceFill(['google_sub' => $identity->sub]);
            if ($user->avatar_url === null && $identity->picture !== null) {
                $user->avatar_url = Str::limit($identity->picture, 255, '');
            }
            $user->save();
        } catch (UniqueConstraintViolationException) {
            throw ApiException::googleAlreadyLinked();
        }

        return $user;
    }

    public function unlink(User $user): User
    {
        if (! $user->hasPassword()) {
            throw ApiException::cannotUnlink();
        }

        $user->forceFill(['google_sub' => null])->save();

        return $user;
    }
}
