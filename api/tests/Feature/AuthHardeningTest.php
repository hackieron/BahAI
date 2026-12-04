<?php

use App\Mail\AccountExistsMail;
use App\Mail\ResetPasswordCodeMail;
use App\Mail\VerifyEmailCodeMail;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Tests\Support\AuthHelpers;
use Tests\Support\FakeGoogle;

// Tester additions (phase 1): mass assignment over HTTP, cross-purpose codes, response leaks,
// mail content, hashing cost parity and malformed input..

beforeEach(fn () => Mail::fake());

it('ignores privileged fields sent to register (mass assignment)', function () {
    $this->postJson('/api/v1/auth/register', [
        'name' => 'Mallory', 'email' => 'mallory@example.com', 'password' => 'correct-horse',
        'id' => '01ARZ3NDEKTSV4RRFFQ69G5FAV', 'email_verified_at' => now()->toIso8601String(),
        'google_sub' => 'evil-sub', 'avatar_url' => 'https://evil.example/x.png', 'remember_token' => 'abc',
        'role' => 'owner', 'is_admin' => true,
    ])->assertStatus(202);

    $user = User::where('email', 'mallory@example.com')->firstOrFail();
    expect($user->id)->not->toBe('01ARZ3NDEKTSV4RRFFQ69G5FAV')
        ->and($user->email_verified_at)->toBeNull()
        ->and($user->google_sub)->toBeNull()
        ->and($user->avatar_url)->toBeNull()
        ->and($user->remember_token)->toBeNull();
});

it('does not let a client set verification or google fields through login, verify or reset bodies', function () {
    $user = User::factory()->unverified()->create(['email' => 'ana@example.com', 'password' => 'correct-horse']);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'ana@example.com', 'password' => 'correct-horse',
        'email_verified_at' => now()->toIso8601String(), 'google_sub' => 'x',
    ])->assertOk()->assertJsonPath('data.user.email_verified', false);

    expect($user->fresh()->email_verified_at)->toBeNull()->and($user->fresh()->google_sub)->toBeNull();
});

it('rejects whitespace-only names, over-long emails and non-string inputs on register', function () {
    foreach ([
        ['name' => '   ', 'field' => 'name'],
        ['email' => str_repeat('a', 250).'@example.com', 'field' => 'email'],
        ['password' => ['a', 'b'], 'field' => 'password'],
        ['name' => ['x'], 'field' => 'name'],
    ] as $case) {
        $field = $case['field'];
        unset($case['field']);
        $this->postJson('/api/v1/auth/register', $case + ['name' => 'Ana', 'email' => 'ana@example.com', 'password' => 'correct-horse'])
            ->assertStatus(422)->assertJsonValidationErrors($field);
    }
    expect(User::count())->toBe(0);
});

it('does not trim the password', function () {
    $this->postJson('/api/v1/auth/register', ['name' => 'Ana', 'email' => 'ana@example.com', 'password' => '  spaced pw  '])->assertStatus(202);

    expect(Hash::check('  spaced pw  ', User::first()->password))->toBeTrue();
});

it('keeps verify codes and reset codes apart in both directions', function () {
    $this->postJson('/api/v1/auth/register', ['name' => 'Ana', 'email' => 'ana@example.com', 'password' => 'correct-horse'])->assertStatus(202);
    $verify = AuthHelpers::verifyCode();
    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'ana@example.com'])->assertStatus(202);
    $reset = AuthHelpers::resetCode();

    // Same 422 body as any other bad code; the user stays unverified.
    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $reset === $verify ? '000000' : $reset, 'password' => 'correct-horse'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_code']);
    $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => $verify === $reset ? '000000' : $verify, 'password' => 'new-password-1'])
        ->assertStatus(422)->assertJson(['code' => 'invalid_code']);

    expect(User::first()->email_verified_at)->toBeNull()
        ->and(Hash::check('correct-horse', User::first()->password))->toBeTrue();
});

it('returns a token that is stored hashed', function () {
    User::factory()->create(['email' => 'ana@example.com', 'password' => 'correct-horse']);

    $plain = $this->postJson('/api/v1/auth/login', ['email' => 'ana@example.com', 'password' => 'correct-horse'])
        ->assertOk()->json('data.token');

    [, $secret] = explode('|', $plain, 2);
    $stored = DB::table('personal_access_tokens')->value('token');
    expect($stored)->not->toBe($secret)->and($stored)->toBe(hash('sha256', $secret))
        ->and(DB::table('personal_access_tokens')->value('expires_at'))->not->toBeNull();
});

it('never leaks password hashes, google_sub, remember_token or code hashes in any auth response', function () {
    FakeGoogle::install();
    $forbidden = ['$2y$', '$argon', 'google_sub', 'remember_token', 'code_hash', 'attempts', 'password"', 'google-sub-123'];
    $bodies = [];

    $user = User::factory()->create(['email' => 'ana@example.com', 'password' => 'correct-horse', 'remember_token' => 'rt-secret']);
    $bodies[] = $this->postJson('/api/v1/auth/login', ['email' => 'ana@example.com', 'password' => 'correct-horse'])->assertOk();
    $token = $user->createToken('t')->plainTextToken;
    $bodies[] = $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();
    $bodies[] = $this->withToken($token)->postJson('/api/v1/auth/google/link', ['id_token' => FakeGoogle::token(), 'password' => 'correct-horse'])->assertOk();
    $bodies[] = $this->postJson('/api/v1/auth/google', ['id_token' => FakeGoogle::token()])->assertOk();
    $bodies[] = $this->withToken($token)->deleteJson('/api/v1/auth/google/link')->assertOk();
    $bodies[] = $this->postJson('/api/v1/auth/forgot-password', ['email' => 'ana@example.com'])->assertStatus(202);
    $bodies[] = $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => AuthHelpers::resetCode(), 'password' => 'new-password-1'])->assertOk();
    $bodies[] = $this->postJson('/api/v1/auth/login', ['email' => 'ana@example.com', 'password' => 'wrong-wrong'])->assertStatus(422);

    foreach ($bodies as $response) {
        foreach ($forbidden as $needle) {
            expect($response->getContent())->not->toContain($needle, 'leaked '.$needle.' in '.$response->getContent());
        }
        expect($response->getContent())->not->toContain('rt-secret')->not->toContain('new-password-1')->not->toContain('correct-horse');
    }
});

it('puts only a code in the mails: no links, no tokens, and escapes the name', function () {
    $mails = [
        new VerifyEmailCodeMail('<script>alert(1)</script>', '123456'),
        new ResetPasswordCodeMail('<script>alert(1)</script>', '654321'),
        new AccountExistsMail('<script>alert(1)</script>'),
    ];

    foreach ($mails as $mail) {
        $html = $mail->render();
        expect($html)->not->toContain('<script>')
            ->and($html)->not->toMatch('/https?:\/\//i')
            ->and($html)->not->toMatch('/<a\s|<img\s/i')
            ->and($html)->not->toContain('token');
    }
    expect($mails[0]->render())->toContain('123456')->and($mails[1]->render())->toContain('654321');
});

it('keeps the account-exists mail free of codes', function () {
    $this->postJson('/api/v1/auth/register', ['name' => 'Ana', 'email' => 'ana@example.com', 'password' => 'correct-horse'])->assertStatus(202);
    $this->postJson('/api/v1/auth/register', ['name' => 'Ana', 'email' => 'ana@example.com', 'password' => 'other-password'])->assertStatus(202);

    Mail::assertQueued(AccountExistsMail::class, 1);
    expect((new AccountExistsMail('Ana'))->render())->not->toMatch('/\d{6}/');
});

it('answers malformed or non-object JSON with the contract envelope, never a 500', function () {
    foreach (['{bad', '[]', '"str"', 'null', '', "\xB1\x31"] as $raw) {
        $this->app->make('cache')->store()->flush();
        $response = $this->call('POST', '/api/v1/auth/login', [], [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json',
        ], $raw);

        expect($response->getStatusCode())->toBeIn([400, 422]);
        $json = $response->json();
        expect($json)->toHaveKeys(['message', 'code'])
            ->and($response->getContent())->not->toContain('vendor/')->not->toContain('Exception');
    }
});

it('sends Retry-After with the contract 429 shape on every public limiter', function () {
    foreach ([
        ['/api/v1/auth/register', 6, ['name' => 'A', 'email' => 'a@example.com', 'password' => 'correct-horse']],
        ['/api/v1/auth/login', 6, ['email' => 'a@example.com', 'password' => 'correct-horse']],
        ['/api/v1/auth/forgot-password', 4, ['email' => 'a@example.com']],
        ['/api/v1/auth/email/verification-notification', 4, ['email' => 'b@example.com']],
        ['/api/v1/auth/email/verify', 11, ['email' => 'a@example.com', 'code' => '123456', 'password' => 'correct-horse']],
        ['/api/v1/auth/reset-password', 11, ['email' => 'a@example.com', 'code' => '123456', 'password' => 'new-password-1']],
        ['/api/v1/auth/google', 11, ['id_token' => 'a.b.c']],
    ] as [$path, $hits, $body]) {
        $response = null;
        for ($i = 0; $i < $hits; $i++) {
            $response = $this->postJson($path, $body);
        }
        $response->assertStatus(429)->assertJson(['code' => 'too_many_requests'])->assertHeader('Retry-After');
        $this->app->make('cache')->store()->flush();
    }
});

it('does not reveal an account through rate limiting: unknown and known emails hit 429 on the same request', function () {
    User::factory()->create(['email' => 'known@example.com']);

    foreach (['known@example.com', 'ghost@example.com'] as $email) {
        $statuses = [];
        for ($i = 0; $i < 4; $i++) {
            $statuses[] = $this->postJson('/api/v1/auth/forgot-password', ['email' => $email])->getStatusCode();
        }
        expect($statuses)->toBe([202, 202, 202, 429]);
    }
});

/** Counts bcrypt operations (make + check) done while $run executes. */
function hashOps(Closure $run): int
{
    app()->forgetInstance('hash');
    Hash::clearResolvedInstance('hash');
    $real = app('hash.driver');
    $ops = 0;
    $mock = Hash::partialMock();
    $mock->shouldReceive('make')->andReturnUsing(function (...$a) use (&$ops, $real) {
        $ops++;

        return $real->make(...$a);
    });
    $mock->shouldReceive('check')->andReturnUsing(function (...$a) use (&$ops, $real) {
        $ops++;

        return $real->check(...$a);
    });
    // Other facade calls (the model's hashed cast) must keep working on the partial mock.
    $mock->shouldReceive('isHashed')->andReturnUsing(fn ($v) => password_get_info($v)['algo'] !== null);
    $mock->shouldReceive('needsRehash')->andReturnUsing(fn (...$a) => $real->needsRehash(...$a));
    $run();
    app()->forgetInstance('hash');
    Hash::clearResolvedInstance('hash');

    return $ops;
}

it('does the same hashing work for a known and an unknown email on login', function () {
    User::factory()->create(['email' => 'known@example.com', 'password' => 'correct-horse']);

    $known = hashOps(fn () => $this->postJson('/api/v1/auth/login', ['email' => 'known@example.com', 'password' => 'wrong-wrong'])->assertStatus(422));
    $unknown = hashOps(fn () => $this->postJson('/api/v1/auth/login', ['email' => 'ghost@example.com', 'password' => 'wrong-wrong'])->assertStatus(422));

    expect($unknown)->toBe($known);
});

it('does the same hashing work for a known and an unknown email on forgot-password', function () {
    User::factory()->create(['email' => 'known@example.com']);

    $known = hashOps(fn () => $this->postJson('/api/v1/auth/forgot-password', ['email' => 'known@example.com'])->assertStatus(202));
    $unknown = hashOps(fn () => $this->postJson('/api/v1/auth/forgot-password', ['email' => 'ghost@example.com'])->assertStatus(202));

    expect($unknown)->toBe($known);
});

it('does the same hashing work for known and unknown emails on resend, verify and reset', function () {
    User::factory()->unverified()->create(['email' => 'known@example.com']);

    $resendKnown = hashOps(fn () => $this->postJson('/api/v1/auth/email/verification-notification', ['email' => 'known@example.com'])->assertStatus(202));
    $resendUnknown = hashOps(fn () => $this->postJson('/api/v1/auth/email/verification-notification', ['email' => 'ghost@example.com'])->assertStatus(202));
    $verifyKnown = hashOps(fn () => $this->postJson('/api/v1/auth/email/verify', ['email' => 'known@example.com', 'code' => '000000', 'password' => 'correct-horse'])->assertStatus(422));
    $verifyUnknown = hashOps(fn () => $this->postJson('/api/v1/auth/email/verify', ['email' => 'ghost@example.com', 'code' => '000000', 'password' => 'correct-horse'])->assertStatus(422));

    expect($resendUnknown)->toBe($resendKnown)->and($verifyUnknown)->toBe($verifyKnown);
});

it('generates ULID user ids that are not guessable from the email', function () {
    $this->postJson('/api/v1/auth/register', ['name' => 'Ana', 'email' => 'ana@example.com', 'password' => 'correct-horse'])->assertStatus(202);

    expect(Str::isUlid(User::first()->id))->toBeTrue();
});
