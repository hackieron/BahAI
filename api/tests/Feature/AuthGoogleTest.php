<?php

use App\Models\User;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\Support\AuthHelpers;
use Tests\Support\FakeGoogle;

beforeEach(fn () => FakeGoogle::install());

it('creates a verified, password-less user for a new Google account', function () {
    $response = $this->postJson('/api/v1/auth/google', ['id_token' => FakeGoogle::token(), 'device_name' => 'Pixel'])
        ->assertStatus(201)
        ->assertJsonStructure(['data' => ['token', 'user' => AuthHelpers::USER_KEYS]])
        ->assertJsonPath('data.user.email', 'person@example.com')
        ->assertJsonPath('data.user.email_verified', true)
        ->assertJsonPath('data.user.has_password', false)
        ->assertJsonPath('data.user.google_linked', true)
        ->assertJsonPath('data.user.avatar_url', 'https://example.com/p.png')
        ->assertJsonPath('data.user.name', 'Pat Person');

    $user = User::firstOrFail();
    expect(Str::isUlid($user->id))->toBeTrue()
        ->and($user->password)->toBeNull()
        ->and($user->google_sub)->toBe('google-sub-123')
        ->and($response->getContent())->not->toContain('google-sub-123');

    $this->withToken($response->json('data.token'))->getJson('/api/v1/auth/me')->assertOk();
});

it('signs in a known Google sub with 200 and creates nobody', function () {
    $user = User::factory()->google('google-sub-123')->create(['email' => 'old@example.com']);

    $this->postJson('/api/v1/auth/google', ['id_token' => FakeGoogle::token(['email' => 'changed@example.com'])])
        ->assertOk()
        ->assertJsonPath('data.user.id', $user->id);

    expect(User::count())->toBe(1)->and($user->fresh()->email)->toBe('old@example.com');
});

it('returns 409 account_exists for an existing email and leaves the account untouched', function () {
    $user = User::factory()->create(['email' => 'person@example.com', 'password' => 'correct-horse']);
    $before = $user->fresh()->getAttributes();

    $this->postJson('/api/v1/auth/google', ['id_token' => FakeGoogle::token(['email' => 'Person@Example.com'])])
        ->assertStatus(409)->assertJson(['code' => 'account_exists']);

    expect(User::count())->toBe(1)->and($user->fresh()->getAttributes())->toBe($before)
        ->and($user->fresh()->google_sub)->toBeNull();
});

it('accepts both Google issuer spellings', function (string $iss) {
    $this->postJson('/api/v1/auth/google', ['id_token' => FakeGoogle::token(['iss' => $iss])])->assertStatus(201);
})->with(['accounts.google.com', 'https://accounts.google.com']);

it('accepts an audience list containing our client id', function () {
    $this->postJson('/api/v1/auth/google', ['id_token' => FakeGoogle::token(['aud' => ['other', FakeGoogle::CLIENT_ID]])])->assertStatus(201);
});

it('rejects bad Google tokens with 422 invalid_google_token and creates nothing', function (string $case) {
    $token = match ($case) {
        'wrong aud' => FakeGoogle::token(['aud' => 'someone-else']),
        'wrong iss' => FakeGoogle::token(['iss' => 'https://evil.example.com']),
        'expired' => FakeGoogle::token(['exp' => time() - 3600]),
        'not yet valid' => FakeGoogle::token(['nbf' => time() + 3600]),
        'email not verified' => FakeGoogle::token(['email_verified' => false]),
        'email_verified string' => FakeGoogle::token(['email_verified' => 'true']),
        'email_verified missing' => FakeGoogle::token(['email_verified' => null]),
        'bad signature' => FakeGoogle::token([], 'kid-1', 'kid-attacker'),
        'unknown kid' => FakeGoogle::token([], 'kid-unknown'),
        'missing sub' => FakeGoogle::token(['sub' => null]),
        'missing email' => FakeGoogle::token(['email' => null]),
        'malformed' => 'not-a-jwt',
        'garbage segments' => 'aaa.bbb.ccc',
    };

    $this->postJson('/api/v1/auth/google', ['id_token' => $token])
        ->assertStatus(422)->assertJson(['code' => 'invalid_google_token']);

    expect(User::count())->toBe(0);
})->with([
    'wrong aud', 'wrong iss', 'expired', 'not yet valid', 'email not verified', 'email_verified string',
    'email_verified missing', 'bad signature', 'unknown kid', 'missing sub', 'missing email', 'malformed',
    'garbage segments',
]);

it('rejects an oversized token at validation', function () {
    $this->postJson('/api/v1/auth/google', ['id_token' => str_repeat('a', 5000).'.b.c'])
        ->assertStatus(422)->assertJson(['code' => 'validation_failed']);
});

it('rejects an unsigned (alg none) token', function () {
    $b64 = fn ($a) => rtrim(strtr(base64_encode(json_encode($a)), '+/', '-_'), '=');
    $token = $b64(['alg' => 'none', 'typ' => 'JWT', 'kid' => 'kid-1']).'.'.$b64([
        'iss' => 'accounts.google.com', 'aud' => FakeGoogle::CLIENT_ID, 'sub' => 's', 'email' => 'a@b.co',
        'email_verified' => true, 'exp' => time() + 3600,
    ]).'.';

    $this->postJson('/api/v1/auth/google', ['id_token' => $token])->assertStatus(422)->assertJson(['code' => 'invalid_google_token']);
});

it('rejects every token when no client id is configured', function () {
    config(['services.google.client_ids' => []]);

    $this->postJson('/api/v1/auth/google', ['id_token' => FakeGoogle::token()])
        ->assertStatus(422)->assertJson(['code' => 'invalid_google_token']);
});

it('returns 503 when Google keys are unreachable', function (string $case) {
    Cache::flush();
    FakeGoogle::replaceJwks(match ($case) {
        'server error' => Http::response('boom', 500),
        'connection failure' => fn () => throw new ConnectionException('down'),
        'garbage body' => Http::response('<html>', 200),
        'empty key set' => Http::response(['keys' => []], 200),
    });

    $this->postJson('/api/v1/auth/google', ['id_token' => FakeGoogle::token()])
        ->assertStatus(503)->assertJson(['code' => 'service_unavailable']);
    expect(User::count())->toBe(0);
})->with(['server error', 'connection failure', 'garbage body', 'empty key set']);

it('validates the request body', function () {
    $this->postJson('/api/v1/auth/google', [])->assertStatus(422)->assertJson(['code' => 'validation_failed'])->assertJsonValidationErrors('id_token');
    $this->postJson('/api/v1/auth/google', ['id_token' => FakeGoogle::token(), 'device_name' => str_repeat('d', 101)])->assertStatus(422);
});

it('rate limits google sign-in to 10 per minute per IP', function () {
    foreach (range(1, 10) as $_) {
        $this->postJson('/api/v1/auth/google', ['id_token' => 'x.y.z'])->assertStatus(422);
    }

    $this->postJson('/api/v1/auth/google', ['id_token' => 'x.y.z'])
        ->assertStatus(429)->assertJson(['code' => 'too_many_requests'])->assertHeader('Retry-After');
});
