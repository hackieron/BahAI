<?php

use App\Exceptions\ApiException;
use App\Services\Google\GoogleIdentity;
use App\Services\Google\JwksGoogleIdTokenVerifier;
use Illuminate\Support\Facades\Http;
use Tests\Support\FakeGoogle;

beforeEach(function () {
    FakeGoogle::install(['kid-1'], ['Cache-Control' => 'public, max-age=300, must-revalidate']);
    $this->verifier = new JwksGoogleIdTokenVerifier;
});

function failsWith(callable $fn, string $code): void
{
    try {
        $fn();
    } catch (ApiException $e) {
        expect($e->errorCode)->toBe($code);

        return;
    }
    throw new RuntimeException('Expected ApiException '.$code);
}

it('returns the identity for a valid token', function () {
    $identity = $this->verifier->verify(FakeGoogle::token(['email' => ' Person@Example.com ']));

    expect($identity)->toBeInstanceOf(GoogleIdentity::class)
        ->and($identity->sub)->toBe('google-sub-123')
        ->and($identity->email)->toBe('person@example.com')
        ->and($identity->name)->toBe('Pat Person');
});

it('caches the key set and honours Cache-Control max-age', function () {
    $this->verifier->verify(FakeGoogle::token());
    $this->verifier->verify(FakeGoogle::token());
    Http::assertSentCount(1);

    $this->travel(301)->seconds();
    $this->verifier->verify(FakeGoogle::token());
    Http::assertSentCount(2);
});

it('looks for rotated keys at most once a minute', function () {
    $unknown = FakeGoogle::token([], 'kid-new');

    failsWith(fn () => $this->verifier->verify($unknown), 'invalid_google_token');
    failsWith(fn () => $this->verifier->verify($unknown), 'invalid_google_token');
    Http::assertSentCount(2); // initial fetch + one refresh; the second attempt hits the cooldown

    $this->travel(61)->seconds();
    failsWith(fn () => $this->verifier->verify($unknown), 'invalid_google_token');
    Http::assertSentCount(3);
});

it('picks up a rotated key after a refresh', function () {
    $this->verifier->verify(FakeGoogle::token());

    FakeGoogle::replaceJwks(Http::response(['keys' => [FakeGoogle::key('kid-1')['jwk'], FakeGoogle::key('kid-new')['jwk']]]));

    expect($this->verifier->verify(FakeGoogle::token([], 'kid-new'))->sub)->toBe('google-sub-123');
});

it('does not fetch keys for obviously malformed tokens', function () {
    failsWith(fn () => $this->verifier->verify('nonsense'), 'invalid_google_token');
    Http::assertNothingSent();
});

it('rejects wrong audience, issuer, expiry, signature and unverified email', function (array $claims, ?string $signWith) {
    failsWith(fn () => $this->verifier->verify(FakeGoogle::token($claims, 'kid-1', $signWith)), 'invalid_google_token');
})->with([
    'aud' => [['aud' => 'x'], null],
    'iss' => [['iss' => 'accounts.google.com.evil.io'], null],
    'exp' => [['exp' => time() - 60], null],
    'signature' => [[], 'kid-attacker'],
    'email_verified' => [['email_verified' => false], null],
]);

it('reports an unreachable key endpoint as service_unavailable', function () {
    Cache::flush();
    FakeGoogle::replaceJwks(Http::response('', 503));

    failsWith(fn () => $this->verifier->verify(FakeGoogle::token()), 'service_unavailable');
});
