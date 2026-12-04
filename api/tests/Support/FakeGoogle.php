<?php

namespace Tests\Support;

use Firebase\JWT\JWT;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use OpenSSLAsymmetricKey;

/** Local RSA keys, a fake JWKS endpoint and a Google ID token minter for tests. No network. */
class FakeGoogle
{
    public const CLIENT_ID = 'test-client.apps.googleusercontent.com';

    public const JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';

    /** @var array<string, array{private: string, jwk: array<string, string>}> */
    private static array $keys = [];

    public static function key(string $kid = 'kid-1'): array
    {
        return self::$keys[$kid] ??= self::makeKey($kid);
    }

    /** Point config at the test client ID and fake the JWKS endpoint with the given key ids. */
    public static function install(array $kids = ['kid-1'], array $headers = []): void
    {
        config(['services.google.client_ids' => [self::CLIENT_ID]]);

        // Key cache and refresh cooldown must not leak between tests, whatever CACHE_STORE the environment sets.
        config(['cache.default' => 'array']);
        Cache::flush();

        Http::preventStrayRequests();
        Http::fake([self::JWKS_URL => Http::response(
            ['keys' => array_map(fn (string $kid) => self::key($kid)['jwk'], $kids)],
            200,
            $headers,
        )]);
    }

    /** Replace the JWKS endpoint behaviour (a Http response or a callable). */
    public static function replaceJwks(mixed $response): void
    {
        Http::swap(new Factory);
        Http::preventStrayRequests();
        Http::fake([self::JWKS_URL => $response]);
    }

    /**
     * @param  array<string, mixed>  $claims  overrides; set a key to null to drop it
     */
    public static function token(array $claims = [], string $kid = 'kid-1', ?string $signWith = null): string
    {
        $base = [
            'iss' => 'https://accounts.google.com',
            'aud' => self::CLIENT_ID,
            'sub' => 'google-sub-123',
            'email' => 'person@example.com',
            'email_verified' => true,
            'name' => 'Pat Person',
            'picture' => 'https://example.com/p.png',
            'iat' => time() - 10,
            'exp' => time() + 3600,
        ];
        $payload = array_filter($claims + $base, fn ($v) => $v !== null);

        return JWT::encode($payload, self::key($signWith ?? $kid)['private'], 'RS256', $kid);
    }

    /** @return array{private: string, jwk: array<string, string>} */
    private static function makeKey(string $kid): array
    {
        $res = self::generate();
        openssl_pkey_export($res, $private, null, self::opensslConfig());
        $details = openssl_pkey_get_details($res);

        $b64 = fn (string $bin) => rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');

        return [
            'private' => $private,
            'jwk' => [
                'kty' => 'RSA', 'alg' => 'RS256', 'use' => 'sig', 'kid' => $kid,
                'n' => $b64($details['rsa']['n']), 'e' => $b64($details['rsa']['e']),
            ],
        ];
    }

    private static function generate(): OpenSSLAsymmetricKey
    {
        $options = ['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA] + self::opensslConfig();
        $res = openssl_pkey_new($options);

        return $res ?: throw new \RuntimeException('Cannot generate an RSA key: '.openssl_error_string());
    }

    /** Windows PHP builds may lack a default openssl.cnf; fall back to the one shipped with PHP. */
    private static function opensslConfig(): array
    {
        $probe = @openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
        if ($probe !== false) {
            return [];
        }

        $candidate = dirname(PHP_BINARY).'/extras/ssl/openssl.cnf';

        return is_file($candidate) ? ['config' => $candidate] : [];
    }
}
