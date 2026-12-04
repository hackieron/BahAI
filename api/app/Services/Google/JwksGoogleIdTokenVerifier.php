<?php

namespace App\Services\Google;

use App\Exceptions\ApiException;
use Firebase\JWT\JWK;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Throwable;

/** Verifies Google ID tokens against Google's published JWKS (cached per its Cache-Control). */
class JwksGoogleIdTokenVerifier implements GoogleIdTokenVerifier
{
    private const CACHE_KEY = 'google:jwks';

    private const REFRESH_LOCK_KEY = 'google:jwks:refreshed';

    private const ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

    public function verify(string $idToken): GoogleIdentity
    {
        // Cheap shape check first: no key fetch for obvious garbage.
        if (substr_count($idToken, '.') !== 2 || strlen($idToken) > 4096) {
            throw ApiException::invalidGoogleToken();
        }

        $claims = $this->decode($idToken);

        $audiences = (array) ($claims['aud'] ?? []);
        $allowed = (array) config('services.google.client_ids', []);
        if ($allowed === [] || array_intersect($audiences, $allowed) === []) {
            throw ApiException::invalidGoogleToken();
        }

        if (! in_array($claims['iss'] ?? null, self::ISSUERS, true)) {
            throw ApiException::invalidGoogleToken();
        }

        if (($claims['email_verified'] ?? null) !== true) {
            throw ApiException::invalidGoogleToken();
        }

        $sub = $claims['sub'] ?? null;
        $email = $claims['email'] ?? null;
        if (! is_string($sub) || $sub === '' || ! is_string($email) || $email === '') {
            throw ApiException::invalidGoogleToken();
        }

        return new GoogleIdentity(
            sub: $sub,
            email: mb_strtolower(trim($email)),
            name: is_string($claims['name'] ?? null) ? $claims['name'] : null,
            picture: is_string($claims['picture'] ?? null) ? $claims['picture'] : null,
        );
    }

    /** @return array<string, mixed> */
    private function decode(string $idToken): array
    {
        $keys = $this->keys(refresh: false);

        try {
            return $this->decodeWith($idToken, $keys);
        } catch (UnknownKey) {
            // Google rotates keys: look once more with fresh keys, at most once a minute.
            $keys = $this->keys(refresh: true);

            try {
                return $this->decodeWith($idToken, $keys);
            } catch (UnknownKey) {
                throw ApiException::invalidGoogleToken();
            }
        }
    }

    /**
     * @param  array<string, Key>  $keys
     * @return array<string, mixed>
     */
    private function decodeWith(string $idToken, array $keys): array
    {
        $previous = JWT::$leeway;
        JWT::$leeway = 10;

        try {
            return (array) JWT::decode($idToken, $keys);
        } catch (\UnexpectedValueException $e) {
            // firebase/php-jwt signals a missing kid / unknown key with these messages.
            if (str_contains($e->getMessage(), '"kid"') || str_contains($e->getMessage(), 'Key ID')) {
                throw new UnknownKey;
            }

            throw ApiException::invalidGoogleToken(); // bad signature, expired, not yet valid, wrong alg, malformed
        } catch (Throwable) {
            throw ApiException::invalidGoogleToken();
        } finally {
            JWT::$leeway = $previous;
        }
    }

    /** @return array<string, Key> */
    private function keys(bool $refresh): array
    {
        $jwks = Cache::get(self::CACHE_KEY);

        if ($jwks === null || ($refresh && Cache::add(self::REFRESH_LOCK_KEY, true, 60))) {
            $jwks = $this->fetch();
        }

        try {
            return JWK::parseKeySet($jwks, 'RS256');
        } catch (Throwable) {
            Cache::forget(self::CACHE_KEY);
            throw ApiException::googleUnavailable();
        }
    }

    /** @return array<string, mixed> */
    private function fetch(): array
    {
        try {
            $response = Http::timeout(5)->retry(2, 100, throw: false)->get((string) config('services.google.jwks_url'));
        } catch (Throwable) {
            throw ApiException::googleUnavailable();
        }

        $jwks = $response->successful() ? $response->json() : null;
        if (! is_array($jwks) || ! is_array($jwks['keys'] ?? null) || $jwks['keys'] === []) {
            throw ApiException::googleUnavailable();
        }

        Cache::put(self::CACHE_KEY, $jwks, $this->ttl((string) $response->header('Cache-Control')));

        return $jwks;
    }

    private function ttl(string $cacheControl): int
    {
        if (preg_match('/max-age=(\d+)/i', $cacheControl, $m) === 1) {
            return max(60, min((int) $m[1], 86400));
        }

        return 3600;
    }
}
