<?php

use App\Mail\AccountExistsMail;
use App\Mail\VerifyEmailCodeMail;
use App\Models\EmailCode;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Tests\Support\AuthHelpers;

beforeEach(fn () => Mail::fake());

function registerPayload(array $overrides = []): array
{
    return $overrides + ['name' => 'Ana Reyes', 'email' => 'ana@example.com', 'password' => 'correct-horse'];
}

it('registers an unverified user and queues a verification code', function () {
    $this->postJson('/api/v1/auth/register', registerPayload(['timezone' => 'Asia/Manila']))
        ->assertStatus(202)
        ->assertExactJson(['data' => ['status' => 'accepted']]);

    $user = User::where('email', 'ana@example.com')->firstOrFail();
    expect(Str::isUlid($user->id))->toBeTrue()
        ->and($user->email_verified_at)->toBeNull()
        ->and($user->timezone)->toBe('Asia/Manila')
        ->and(Hash::check('correct-horse', $user->password))->toBeTrue();

    Mail::assertQueued(VerifyEmailCodeMail::class, 1);
    Mail::assertQueued(VerifyEmailCodeMail::class, fn ($m) => $m->hasTo('ana@example.com') && preg_match('/^\d{6}$/', $m->code) === 1);

    $row = EmailCode::where('user_id', $user->id)->firstOrFail();
    expect($row->purpose)->toBe('verify_email')
        ->and($row->code_hash)->not->toBe(AuthHelpers::verifyCode())
        ->and(Hash::check(AuthHelpers::verifyCode(), $row->code_hash))->toBeTrue();
});

it('defaults the timezone to UTC', function () {
    $this->postJson('/api/v1/auth/register', registerPayload())->assertStatus(202);

    expect(User::first()->timezone)->toBe('UTC');
});

it('trims and lowercases the email', function () {
    $this->postJson('/api/v1/auth/register', registerPayload(['email' => '  Ana@Example.COM ']))->assertStatus(202);

    expect(User::first()->email)->toBe('ana@example.com');
});

it('answers a duplicate email identically, sends the account-exists mail and creates nothing', function () {
    $first = $this->postJson('/api/v1/auth/register', registerPayload());
    $existing = User::first();
    $hash = $existing->password;

    $second = $this->postJson('/api/v1/auth/register', registerPayload(['name' => 'Other', 'email' => 'ANA@example.com', 'password' => 'another-pass-1']));

    $second->assertStatus(202);
    expect($second->getContent())->toBe($first->getContent())
        ->and(User::count())->toBe(1)
        ->and($existing->fresh()->password)->toBe($hash)
        ->and($existing->fresh()->name)->toBe('Ana Reyes');
    Mail::assertQueued(AccountExistsMail::class, 1);
    Mail::assertQueued(VerifyEmailCodeMail::class, 1);
});

it('treats an unverified squatted email as existing', function () {
    User::factory()->unverified()->create(['email' => 'ana@example.com']);

    $this->postJson('/api/v1/auth/register', registerPayload())->assertStatus(202);

    expect(User::count())->toBe(1);
    Mail::assertQueued(AccountExistsMail::class, 1);
    Mail::assertNotQueued(VerifyEmailCodeMail::class);
});

it('never returns a token or any user data', function () {
    $content = $this->postJson('/api/v1/auth/register', registerPayload())->getContent();

    expect($content)->not->toContain('token')->not->toContain('ana@example.com');
});

it('validates register fields', function (array $overrides, string $field) {
    $this->postJson('/api/v1/auth/register', registerPayload($overrides))
        ->assertStatus(422)
        ->assertJson(['code' => 'validation_failed'])
        ->assertJsonValidationErrors($field);
    Mail::assertNothingQueued();
})->with([
    'missing name' => [['name' => ''], 'name'],
    'long name' => [['name' => str_repeat('a', 81)], 'name'],
    'bad email' => [['email' => 'not-an-email'], 'email'],
    'array email' => [['email' => ['a@b.co']], 'email'],
    'long email' => [['email' => str_repeat('a', 250).'@b.co'], 'email'],
    'short password' => [['password' => 'short'], 'password'],
    'long password' => [['password' => str_repeat('a', 73)], 'password'],
    'bad timezone' => [['timezone' => 'Mars/Base'], 'timezone'],
]);

it('rate limits register to 5 per minute per IP', function () {
    foreach (range(1, 5) as $i) {
        $this->postJson('/api/v1/auth/register', registerPayload(['email' => "u{$i}@example.com"]))->assertStatus(202);
    }

    $this->postJson('/api/v1/auth/register', registerPayload(['email' => 'u6@example.com']))
        ->assertStatus(429)
        ->assertHeader('Retry-After')
        ->assertJson(['code' => 'too_many_requests']);
});
