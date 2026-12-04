<?php

use App\Models\User;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\Support\AuthHelpers;

beforeEach(function () {
    $this->user = User::factory()->create(['email' => 'ana@example.com', 'password' => 'correct-horse']);
});

it('logs in and returns a token plus the user', function () {
    $response = $this->postJson('/api/v1/auth/login', ['email' => 'ana@example.com', 'password' => 'correct-horse', 'device_name' => 'Pixel 8'])
        ->assertOk()
        ->assertJsonStructure(['data' => ['token', 'user' => AuthHelpers::USER_KEYS]])
        ->assertJsonPath('data.user.id', $this->user->id)
        ->assertJsonPath('data.user.email_verified', true)
        ->assertJsonPath('data.user.has_password', true)
        ->assertJsonPath('data.user.google_linked', false);

    $token = PersonalAccessToken::first();
    expect($token->name)->toBe('Pixel 8')
        ->and($token->expires_at->between(now()->addDays(59), now()->addDays(61)))->toBeTrue()
        ->and($response->json('data.user'))->toHaveKeys(AuthHelpers::USER_KEYS)
        ->and(array_keys($response->json('data.user')))->toEqualCanonicalizing(AuthHelpers::USER_KEYS);
});

it('is case-insensitive on the email', function () {
    $this->postJson('/api/v1/auth/login', ['email' => ' ANA@Example.com ', 'password' => 'correct-horse'])->assertOk();
});

it('gives the same 422 for wrong password, unknown email and Google-only accounts', function () {
    User::factory()->google()->create(['email' => 'g@example.com']);

    $responses = collect([
        ['ana@example.com', 'wrong-password'],
        ['ghost@example.com', 'correct-horse'],
        ['g@example.com', 'anything-at-all'],
    ])->map(fn ($c) => $this->postJson('/api/v1/auth/login', ['email' => $c[0], 'password' => $c[1]]));

    $responses->each(fn ($r) => $r->assertStatus(422)->assertJson(['code' => 'invalid_credentials']));
    expect($responses->map->getContent()->unique())->toHaveCount(1);
    expect(PersonalAccessToken::count())->toBe(0);
});

it('lets an unverified user in but blocks verified-only routes', function () {
    User::factory()->unverified()->create(['email' => 'new@example.com', 'password' => 'correct-horse']);

    $token = $this->postJson('/api/v1/auth/login', ['email' => 'new@example.com', 'password' => 'correct-horse'])
        ->assertOk()
        ->assertJsonPath('data.user.email_verified', false)
        ->json('data.token');

    $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();
    $this->withToken($token)->deleteJson('/api/v1/auth/google/link')
        ->assertStatus(403)->assertJson(['code' => 'email_unverified']);
});

it('validates login input', function (array $payload, string $field) {
    $this->postJson('/api/v1/auth/login', $payload)
        ->assertStatus(422)->assertJson(['code' => 'validation_failed'])->assertJsonValidationErrors($field);
})->with([
    'no email' => [['password' => 'x'], 'email'],
    'bad email' => [['email' => 'nope', 'password' => 'x'], 'email'],
    'no password' => [['email' => 'a@b.co'], 'password'],
    'long device' => [['email' => 'a@b.co', 'password' => 'x', 'device_name' => str_repeat('d', 101)], 'device_name'],
]);

it('rate limits login to 5 per minute per email and IP', function () {
    foreach (range(1, 5) as $_) {
        $this->postJson('/api/v1/auth/login', ['email' => 'ana@example.com', 'password' => 'wrong'])->assertStatus(422);
    }

    $this->postJson('/api/v1/auth/login', ['email' => 'ANA@example.com', 'password' => 'correct-horse'])
        ->assertStatus(429)->assertJson(['code' => 'too_many_requests'])->assertHeader('Retry-After');

    // a different email from the same IP is still allowed
    $this->postJson('/api/v1/auth/login', ['email' => 'other@example.com', 'password' => 'wrong'])->assertStatus(422);
});

it('rate limits login to 30 per minute per IP', function () {
    foreach (range(1, 30) as $i) {
        $this->postJson('/api/v1/auth/login', ['email' => "u{$i}@example.com", 'password' => 'wrong'])->assertStatus(422);
    }

    $this->postJson('/api/v1/auth/login', ['email' => 'u31@example.com', 'password' => 'wrong'])->assertStatus(429);
});
