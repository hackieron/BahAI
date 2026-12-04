<?php

use App\Mail\VerifyEmailCodeMail;
use App\Models\EmailCode;
use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Tests\Support\AuthHelpers;

beforeEach(function () {
    Mail::fake();
    $this->postJson('/api/v1/auth/register', ['name' => 'Ana', 'email' => 'ana@example.com', 'password' => 'correct-horse']);
    $this->code = AuthHelpers::verifyCode();
});

function wrongCode(string $right): string
{
    return $right === '000000' ? '111111' : '000000';
}

it('verifies with the right code and returns a working token', function () {
    $response = $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'correct-horse'])
        ->assertOk()
        ->assertJsonStructure(['data' => ['token', 'user' => AuthHelpers::USER_KEYS]])
        ->assertJsonPath('data.user.email_verified', true);

    expect(User::first()->email_verified_at)->not->toBeNull();

    $this->withToken($response->json('data.token'))->getJson('/api/v1/auth/me')
        ->assertOk()->assertJsonPath('data.email', 'ana@example.com');
});

it('accepts a differently cased email', function () {
    $this->postJson('/api/v1/auth/email/verify', ['email' => ' ANA@example.com ', 'code' => $this->code, 'password' => 'correct-horse'])->assertOk();
});

it('burns the code after 5 wrong attempts', function () {
    foreach (range(1, 5) as $_) {
        $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => wrongCode($this->code), 'password' => 'correct-horse'])
            ->assertStatus(422)->assertJson(['code' => 'invalid_code']);
    }

    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'correct-horse'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_code']);

    expect(User::first()->email_verified_at)->toBeNull();
});

it('rejects an expired code', function () {
    $this->travel(16)->minutes();

    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'correct-horse'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_code']);
});

it('accepts the code just before it expires', function () {
    $this->travel(14)->minutes();

    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'correct-horse'])->assertOk();
});

it('rejects a code from another purpose', function () {
    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'ana@example.com'])->assertStatus(202);
    $resetCode = AuthHelpers::resetCode();

    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $resetCode, 'password' => 'correct-horse'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_code']);
});

it('cannot reuse a consumed code', function () {
    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'correct-horse'])->assertOk();

    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'correct-horse'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_code']);
});

it('answers unknown email, wrong code and already verified with the same 422 body', function () {
    $wrong = $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => wrongCode($this->code), 'password' => 'correct-horse']);
    $unknown = $this->postJson('/api/v1/auth/email/verify', ['email' => 'ghost@example.com', 'code' => '123456', 'password' => 'correct-horse']);
    User::factory()->create(['email' => 'done@example.com']);
    $verified = $this->postJson('/api/v1/auth/email/verify', ['email' => 'done@example.com', 'code' => '123456', 'password' => 'correct-horse']);

    $wrong->assertStatus(422);
    expect($unknown->getContent())->toBe($wrong->getContent())
        ->and($verified->getContent())->toBe($wrong->getContent())
        ->and($unknown->status())->toBe(422);
});

it('validates the code format', function (mixed $code) {
    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $code, 'password' => 'correct-horse'])
        ->assertStatus(422)->assertJson(['code' => 'validation_failed'])->assertJsonValidationErrors('code');
})->with(['letters' => 'abcdef', 'short' => '12345', 'long' => '1234567', 'empty' => '', 'array' => [['123456']]]);

it('rate limits verify to 10 per minute per email and IP', function () {
    foreach (range(1, 10) as $_) {
        $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => wrongCode($this->code), 'password' => 'correct-horse'])->assertStatus(422);
    }

    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => wrongCode($this->code), 'password' => 'correct-horse'])
        ->assertStatus(429)->assertJson(['code' => 'too_many_requests'])->assertHeader('Retry-After');
});

it('resend answers 202 with identical bodies for unknown, verified and unverified emails', function () {
    User::factory()->create(['email' => 'done@example.com']);

    $bodies = collect(['ana@example.com', 'done@example.com', 'ghost@example.com'])->map(
        fn ($email) => $this->postJson('/api/v1/auth/email/verification-notification', ['email' => $email])
            ->assertStatus(202)->getContent()
    );

    expect($bodies->unique())->toHaveCount(1);
    // 1 from register + 1 resend to the unverified account only
    Mail::assertQueued(VerifyEmailCodeMail::class, 2);
    Mail::assertNotQueued(VerifyEmailCodeMail::class, fn ($m) => $m->hasTo('done@example.com') || $m->hasTo('ghost@example.com'));
});

it('resend replaces the old code', function () {
    $this->postJson('/api/v1/auth/email/verification-notification', ['email' => 'ana@example.com'])->assertStatus(202);
    $new = AuthHelpers::verifyCode();

    expect(EmailCode::count())->toBe(1);

    if ($new !== $this->code) {
        $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'correct-horse'])->assertStatus(422);
    }
    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $new, 'password' => 'correct-horse'])->assertOk();
});

it('validates and rate limits resend (3 per minute per email, 10 per IP)', function () {
    $this->postJson('/api/v1/auth/email/verification-notification', ['email' => 'nope'])->assertStatus(422);

    foreach (range(1, 3) as $_) {
        $this->postJson('/api/v1/auth/email/verification-notification', ['email' => 'ana@example.com'])->assertStatus(202);
    }
    $this->postJson('/api/v1/auth/email/verification-notification', ['email' => 'ANA@example.com'])
        ->assertStatus(429)->assertJson(['code' => 'too_many_requests']);

    // another email still passes until the per-IP cap of 10
    foreach (range(1, 6) as $i) {
        $this->postJson('/api/v1/auth/email/verification-notification', ['email' => "x{$i}@example.com"])->assertStatus(202);
    }
    $this->postJson('/api/v1/auth/email/verification-notification', ['email' => 'y@example.com'])->assertStatus(429);
});

it('blocks pre-registration takeover: the squatter password and token do not survive the owner', function () {
    // Attacker registers the victim's email with their own password and logs in.
    $this->postJson('/api/v1/auth/register', ['name' => 'Evil', 'email' => 'victim@example.com', 'password' => 'attacker-pass-1'])->assertStatus(202);
    $attackerToken = $this->postJson('/api/v1/auth/login', ['email' => 'victim@example.com', 'password' => 'attacker-pass-1'])
        ->assertOk()->json('data.token');

    // The real owner asks for a code (resend is public) and verifies with a password they picked.
    $this->postJson('/api/v1/auth/email/verification-notification', ['email' => 'victim@example.com'])->assertStatus(202);
    $code = AuthHelpers::verifyCode();
    $this->postJson('/api/v1/auth/email/verify', ['email' => 'victim@example.com', 'code' => $code, 'password' => 'owner-pass-999'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_credentials']);

    $victim = User::where('email', 'victim@example.com')->first();
    expect($victim->email_verified_at)->toBeNull();
    $this->withToken($attackerToken)->deleteJson('/api/v1/auth/google/link')
        ->assertStatus(403)->assertJson(['code' => 'email_unverified']);

    // The owner takes the account back through forgot/reset.
    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'victim@example.com'])->assertStatus(202);
    $this->postJson('/api/v1/auth/reset-password', ['email' => 'victim@example.com', 'code' => AuthHelpers::resetCode(), 'password' => 'owner-pass-999'])
        ->assertOk();

    $this->app['auth']->forgetGuards();
    $this->withToken($attackerToken)->getJson('/api/v1/auth/me')->assertStatus(401);
    $this->postJson('/api/v1/auth/login', ['email' => 'victim@example.com', 'password' => 'attacker-pass-1'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_credentials']);
});

it('revokes every other token when verification succeeds', function () {
    $old = $this->postJson('/api/v1/auth/login', ['email' => 'ana@example.com', 'password' => 'correct-horse'])->assertOk()->json('data.token');

    $new = $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'correct-horse'])
        ->assertOk()->json('data.token');

    expect(User::first()->tokens()->count())->toBe(1);
    $this->app['auth']->forgetGuards();
    $this->withToken($old)->getJson('/api/v1/auth/me')->assertStatus(401);
    $this->app['auth']->forgetGuards();
    $this->withToken($new)->getJson('/api/v1/auth/me')->assertOk();
});

it('burns the code after 5 wrong passwords, even with the right code', function () {
    foreach (range(1, 5) as $_) {
        $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'not-the-password'])
            ->assertStatus(422)->assertJson(['code' => 'invalid_credentials']);
    }

    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'correct-horse'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_code']);

    expect(User::first()->email_verified_at)->toBeNull();
});

it('does not consume the code on a wrong password', function () {
    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'not-the-password'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_credentials']);

    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => 'correct-horse'])->assertOk();
});

it('answers a wrong code with invalid_code even when the password is right', function () {
    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => wrongCode($this->code), 'password' => 'correct-horse'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_code']);
});

it('requires a password to verify', function (mixed $password) {
    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code, 'password' => $password])
        ->assertStatus(422)->assertJson(['code' => 'validation_failed'])->assertJsonValidationErrors('password');
})->with(['empty' => '', 'array' => [['x']], 'too long' => fn () => str_repeat('a', 1001)]);

it('requires the password field to be present', function () {
    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $this->code])
        ->assertStatus(422)->assertJson(['code' => 'validation_failed'])->assertJsonValidationErrors('password');
});
