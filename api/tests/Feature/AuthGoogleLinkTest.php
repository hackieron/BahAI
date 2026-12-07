<?php

use App\Models\User;
use Illuminate\Support\Facades\Http;
use Tests\Support\AuthHelpers;
use Tests\Support\FakeGoogle;

beforeEach(function () {
    FakeGoogle::install();
    $this->user = User::factory()->create(['email' => 'ana@example.com', 'password' => 'correct-horse']);
    $this->token = $this->user->createToken('t')->plainTextToken;
});

function linkAs($test, string $token, array $body)
{
    return $test->withToken($token)->postJson('/api/v1/auth/google/link', $body);
}

it('links Google when the password is right, even if the Google email differs', function () {
    $response = linkAs($this, $this->token, ['id_token' => FakeGoogle::token(['email' => 'different@gmail.com']), 'password' => 'correct-horse'])
        ->assertOk()
        ->assertJsonPath('data.google_linked', true)
        ->assertJsonPath('data.email', 'ana@example.com')
        ->assertJsonPath('data.avatar_url', 'https://example.com/p.png');

    expect(array_keys($response->json('data')))->toEqualCanonicalizing(AuthHelpers::USER_KEYS)
        ->and($this->user->fresh()->google_sub)->toBe('google-sub-123');
});

it('does not need a password when the account has none', function () {
    $user = User::factory()->create(['password' => null]);
    $token = $user->createToken('t')->plainTextToken;

    linkAs($this, $token, ['id_token' => FakeGoogle::token()])->assertOk()->assertJsonPath('data.google_linked', true);
});

it('requires the password: missing is validation_failed, wrong is invalid_credentials', function () {
    linkAs($this, $this->token, ['id_token' => FakeGoogle::token()])
        ->assertStatus(422)->assertJson(['code' => 'validation_failed'])->assertJsonValidationErrors('password');

    linkAs($this, $this->token, ['id_token' => FakeGoogle::token(), 'password' => 'wrong'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_credentials']);

    expect($this->user->fresh()->google_sub)->toBeNull();
});

it('rejects a sub that belongs to another user', function () {
    User::factory()->google('google-sub-123')->create();

    linkAs($this, $this->token, ['id_token' => FakeGoogle::token(), 'password' => 'correct-horse'])
        ->assertStatus(409)->assertJson(['code' => 'google_already_linked']);

    expect($this->user->fresh()->google_sub)->toBeNull();
});

it('rejects linking when the account is already linked', function () {
    $this->user->forceFill(['google_sub' => 'existing-sub'])->save();

    linkAs($this, $this->token, ['id_token' => FakeGoogle::token(), 'password' => 'correct-horse'])
        ->assertStatus(409)->assertJson(['code' => 'google_already_linked']);

    expect($this->user->fresh()->google_sub)->toBe('existing-sub');
});

it('rejects bad Google tokens on link with 422', function () {
    linkAs($this, $this->token, ['id_token' => FakeGoogle::token(['aud' => 'nope']), 'password' => 'correct-horse'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_google_token']);
    linkAs($this, $this->token, ['id_token' => FakeGoogle::token(['email_verified' => false]), 'password' => 'correct-horse'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_google_token']);
});

it('returns 503 on link when Google keys are unreachable', function () {
    FakeGoogle::replaceJwks(Http::response('', 500));

    linkAs($this, $this->token, ['id_token' => FakeGoogle::token(), 'password' => 'correct-horse'])
        ->assertStatus(503)->assertJson(['code' => 'service_unavailable']);
});

it('requires id_token and returns 403 for unverified users', function () {
    linkAs($this, $this->token, ['password' => 'correct-horse'])->assertStatus(422)->assertJsonValidationErrors('id_token');

    app('auth')->forgetGuards(); // the guard caches the user between requests in one test
    $unverified = User::factory()->unverified()->create();
    linkAs($this, $unverified->createToken('t')->plainTextToken, ['id_token' => FakeGoogle::token()])
        ->assertStatus(403)->assertJson(['code' => 'email_unverified']);
});

it('rate limits link to 10 per minute per IP', function () {
    foreach (range(1, 10) as $_) {
        linkAs($this, $this->token, ['id_token' => 'x.y.z', 'password' => 'correct-horse'])->assertStatus(422);
    }

    linkAs($this, $this->token, ['id_token' => 'x.y.z', 'password' => 'correct-horse'])->assertStatus(429);
});

it('unlinks Google when the account has a password', function () {
    $this->user->forceFill(['google_sub' => 'existing-sub'])->save();

    $this->withToken($this->token)->deleteJson('/api/v1/auth/google/link')
        ->assertOk()->assertJsonPath('data.google_linked', false)->assertJsonPath('data.has_password', true);

    expect($this->user->fresh()->google_sub)->toBeNull();
});

it('refuses to unlink a password-less account', function () {
    $user = User::factory()->google('abc')->create();

    $this->withToken($user->createToken('t')->plainTextToken)->deleteJson('/api/v1/auth/google/link')
        ->assertStatus(409)->assertJson(['code' => 'cannot_unlink']);

    expect($user->fresh()->google_sub)->toBe('abc');
});

it('lets the user sign in with Google again after unlink and relink', function () {
    linkAs($this, $this->token, ['id_token' => FakeGoogle::token(), 'password' => 'correct-horse'])->assertOk();

    $this->postJson('/api/v1/auth/google', ['id_token' => FakeGoogle::token()])
        ->assertOk()->assertJsonPath('data.user.id', $this->user->id);
});
