<?php

use App\Mail\ResetPasswordCodeMail;
use App\Models\EmailCode;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\PersonalAccessToken;
use Tests\Support\AuthHelpers;

beforeEach(function () {
    Mail::fake();
    $this->user = User::factory()->create(['email' => 'ana@example.com', 'password' => 'old-password-1']);
});

function requestResetCode($test, string $email = 'ana@example.com'): string
{
    $test->postJson('/api/v1/auth/forgot-password', ['email' => $email])->assertStatus(202);

    return AuthHelpers::resetCode();
}

it('forgot-password answers identically for known and unknown emails and mails only known ones', function () {
    $known = $this->postJson('/api/v1/auth/forgot-password', ['email' => 'ana@example.com']);
    $unknown = $this->postJson('/api/v1/auth/forgot-password', ['email' => 'ghost@example.com']);

    $known->assertStatus(202)->assertExactJson(['data' => ['status' => 'accepted']]);
    expect($unknown->status())->toBe(202)->and($unknown->getContent())->toBe($known->getContent());
    Mail::assertQueued(ResetPasswordCodeMail::class, 1);
    Mail::assertQueued(ResetPasswordCodeMail::class, fn ($m) => $m->hasTo('ana@example.com'));
    expect(EmailCode::where('purpose', 'reset_password')->count())->toBe(1);
});

it('validates forgot-password input', function () {
    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nope'])
        ->assertStatus(422)->assertJson(['code' => 'validation_failed']);
});

it('resets the password, revokes every old token and returns a new one', function () {
    $this->user->createToken('a');
    $this->user->createToken('b');
    $code = requestResetCode($this);

    $response = $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => $code, 'password' => 'new-password-9'])
        ->assertOk()
        ->assertJsonStructure(['data' => ['token', 'user' => AuthHelpers::USER_KEYS]]);

    expect(Hash::check('new-password-9', $this->user->fresh()->password))->toBeTrue()
        ->and(PersonalAccessToken::count())->toBe(1);

    $this->withToken($response->json('data.token'))->getJson('/api/v1/auth/me')->assertOk();
    $this->postJson('/api/v1/auth/login', ['email' => 'ana@example.com', 'password' => 'new-password-9'])->assertOk();
});

it('marks an unverified email as verified and drops the pending verify code', function () {
    $squatted = User::factory()->unverified()->create(['email' => 'squat@example.com']);
    $this->postJson('/api/v1/auth/email/verification-notification', ['email' => 'squat@example.com'])->assertStatus(202);
    $code = requestResetCode($this, 'squat@example.com');

    $this->postJson('/api/v1/auth/reset-password', ['email' => 'squat@example.com', 'code' => $code, 'password' => 'new-password-9'])->assertOk();

    expect($squatted->fresh()->email_verified_at)->not->toBeNull()
        ->and(EmailCode::where('user_id', $squatted->id)->where('purpose', 'verify_email')->exists())->toBeFalse();
});

it('lets a Google-only account set a password', function () {
    $g = User::factory()->google()->create(['email' => 'g@example.com']);
    $code = requestResetCode($this, 'g@example.com');

    $this->postJson('/api/v1/auth/reset-password', ['email' => 'g@example.com', 'code' => $code, 'password' => 'new-password-9'])
        ->assertOk()->assertJsonPath('data.user.has_password', true);
});

it('rejects a wrong code and leaves the password alone', function () {
    $code = requestResetCode($this);
    $bad = $code === '000000' ? '111111' : '000000';

    $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => $bad, 'password' => 'new-password-9'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_code']);

    expect(Hash::check('old-password-1', $this->user->fresh()->password))->toBeTrue();
});

it('burns the reset code after 5 wrong attempts', function () {
    $code = requestResetCode($this);
    $bad = $code === '000000' ? '111111' : '000000';

    foreach (range(1, 5) as $_) {
        $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => $bad, 'password' => 'new-password-9'])->assertStatus(422);
    }

    $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => $code, 'password' => 'new-password-9'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_code']);
});

it('rejects expired and reused reset codes', function () {
    $code = requestResetCode($this);
    $this->travel(16)->minutes();
    $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => $code, 'password' => 'new-password-9'])->assertStatus(422);
    $this->travelBack();

    $code = requestResetCode($this);
    $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => $code, 'password' => 'new-password-9'])->assertOk();
    $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => $code, 'password' => 'third-password-9'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_code']);
});

it('rejects a verify code on reset and an unknown email with the same body', function () {
    $this->postJson('/api/v1/auth/register', ['name' => 'N', 'email' => 'new@example.com', 'password' => 'correct-horse']);
    $verifyCode = AuthHelpers::verifyCode();

    $wrongPurpose = $this->postJson('/api/v1/auth/reset-password', ['email' => 'new@example.com', 'code' => $verifyCode, 'password' => 'new-password-9']);
    $unknown = $this->postJson('/api/v1/auth/reset-password', ['email' => 'ghost@example.com', 'code' => '123456', 'password' => 'new-password-9']);

    $wrongPurpose->assertStatus(422)->assertJson(['code' => 'invalid_code']);
    expect($unknown->status())->toBe(422)->and($unknown->getContent())->toBe($wrongPurpose->getContent());
});

it('validates reset input', function (array $overrides, string $field) {
    $this->postJson('/api/v1/auth/reset-password', $overrides + ['email' => 'ana@example.com', 'code' => '123456', 'password' => 'new-password-9'])
        ->assertStatus(422)->assertJson(['code' => 'validation_failed'])->assertJsonValidationErrors($field);
})->with([
    'short password' => [['password' => 'short'], 'password'],
    'long password' => [['password' => str_repeat('a', 73)], 'password'],
    'bad code' => [['code' => 'abc'], 'code'],
    'bad email' => [['email' => 'x'], 'email'],
]);

it('rate limits forgot-password and reset-password', function () {
    foreach (range(1, 3) as $_) {
        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'ana@example.com'])->assertStatus(202);
    }
    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'ana@example.com'])->assertStatus(429)->assertJson(['code' => 'too_many_requests']);

    foreach (range(1, 10) as $_) {
        $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => '123456', 'password' => 'new-password-9'])->assertStatus(422);
    }
    $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => '123456', 'password' => 'new-password-9'])
        ->assertStatus(429)->assertHeader('Retry-After');
});
