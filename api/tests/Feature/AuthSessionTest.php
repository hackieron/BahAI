<?php

use App\Models\User;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\Support\AuthHelpers;

function forgetAuthGuards(): void
{
    app('auth')->forgetGuards();
}

it('returns the current user on me', function () {
    $user = User::factory()->create();
    $token = $user->createToken('t')->plainTextToken;

    $this->withToken($token)->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.id', $user->id)
        ->assertJsonPath('data.email', $user->email);
});

it('never exposes secrets on me', function () {
    $user = User::factory()->google('secret-sub-value')->create();
    $token = $user->createToken('t')->plainTextToken;

    $response = $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();

    expect(array_keys($response->json('data')))->toEqualCanonicalizing(AuthHelpers::USER_KEYS);
    expect($response->getContent())
        ->not->toContain('secret-sub-value')
        ->not->toContain('remember_token')
        ->not->toContain('google_sub')
        ->not->toContain($user->getRawOriginal('remember_token'));
});

it('returns 401 without a token or with a bad one', function (string $method, string $uri) {
    $this->json($method, $uri)->assertStatus(401)->assertJson(['code' => 'unauthenticated']);
    $this->withToken('999|garbage')->json($method, $uri)->assertStatus(401)->assertJson(['code' => 'unauthenticated']);
})->with([
    ['GET', '/api/v1/auth/me'],
    ['POST', '/api/v1/auth/logout'],
    ['POST', '/api/v1/auth/google/link'],
    ['DELETE', '/api/v1/auth/google/link'],
]);

it('returns 401 for an expired token', function () {
    $user = User::factory()->create();
    $token = $user->createToken('t', ['*'], now()->subMinute())->plainTextToken;

    $this->withToken($token)->getJson('/api/v1/auth/me')->assertStatus(401)->assertJson(['code' => 'unauthenticated']);
});

it('expires tokens after the configured lifetime', function () {
    $user = User::factory()->create(['password' => 'correct-horse']);
    $token = $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'correct-horse'])->json('data.token');

    $this->travel(59)->days();
    $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();

    forgetAuthGuards();
    $this->travel(2)->days();
    $this->withToken($token)->getJson('/api/v1/auth/me')->assertStatus(401);
});

it('logout deletes only the current token', function () {
    $user = User::factory()->create();
    $phone = $user->createToken('phone')->plainTextToken;
    $user->createToken('laptop');

    $this->withToken($phone)->postJson('/api/v1/auth/logout')->assertNoContent();

    expect(PersonalAccessToken::count())->toBe(1)
        ->and(PersonalAccessToken::first()->name)->toBe('laptop');

    forgetAuthGuards();
    $this->withToken($phone)->getJson('/api/v1/auth/me')->assertStatus(401);
});

it('lets unverified users call me and logout', function () {
    $user = User::factory()->unverified()->create();
    $token = $user->createToken('t')->plainTextToken;

    $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.email_verified', false);
    $this->withToken($token)->postJson('/api/v1/auth/logout')->assertNoContent();
});

it('blocks unverified users on verified-only routes with a JSON 403', function () {
    $user = User::factory()->unverified()->create();
    $token = $user->createToken('t')->plainTextToken;

    $this->withToken($token)->postJson('/api/v1/auth/google/link', ['id_token' => 'x'])
        ->assertStatus(403)->assertExactJson(['message' => 'Your email address is not verified.', 'code' => 'email_unverified']);
    $this->withToken($token)->deleteJson('/api/v1/auth/google/link')->assertStatus(403)->assertJson(['code' => 'email_unverified']);
});
