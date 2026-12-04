<?php

use App\Exceptions\ApiException;
use App\Jobs\DiscardAuthMail;
use App\Mail\ResetPasswordCodeMail;
use App\Models\User;
use App\Services\DummyHash;
use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Mail;
use Tests\Support\AuthHelpers;
use Tests\Support\FakeGoogle;

// Fixes for docs/bugs/1-1, 1-3, 1-4 and 1-7. hashOps() lives in AuthHardeningTest.php.

beforeEach(fn () => Mail::fake());

// ---- 1-3: nothing sensitive reaches the log -------------------------------------------------

it('writes nothing containing passwords, codes or tokens to the log on failed auth requests', function () {
    Mail::fake();
    FakeGoogle::install();
    $log = tempnam(sys_get_temp_dir(), 'bahai-log');
    config(['logging.default' => 'single', 'logging.channels.single.path' => $log]);

    $user = User::factory()->create(['email' => 'ana@example.com', 'password' => 'correct-horse']);
    $token = $user->createToken('t')->plainTextToken;

    $this->postJson('/api/v1/auth/login', ['email' => 'ana@example.com', 'password' => 'leaky-password-1'])->assertStatus(422);
    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => '987654', 'password' => 'correct-horse'])->assertStatus(422);
    $this->postJson('/api/v1/auth/reset-password', ['email' => 'ana@example.com', 'code' => '987654', 'password' => 'leaky-password-2'])->assertStatus(422);
    $this->withToken($token)->postJson('/api/v1/auth/google/link', ['id_token' => 'bad.leaky.token', 'password' => 'leaky-password-3'])->assertStatus(422);
    $this->postJson('/api/v1/auth/login', ['email' => 'ana@example.com'])->assertStatus(422);

    $contents = (string) file_get_contents($log);
    @unlink($log);

    expect($contents)->not->toContain('leaky-password')->not->toContain('987654')->not->toContain('bad.leaky.token')
        ->and($contents)->not->toContain('ApiException');
});

it('does not report ApiException at all', function () {
    expect(app(ExceptionHandler::class)->shouldReport(ApiException::invalidCode()))->toBeFalse();
});

it('keeps call arguments out of stack traces', function () {
    expect(ini_get('zend.exception_ignore_args'))->toBeIn(['1', 'On', 'on', 1]);
});

// ---- 1-1: same work for known and unknown emails --------------------------------------------

it('does the same hashing work for existing and new emails on register', function () {
    User::factory()->create(['email' => 'known@example.com']);
    $body = fn (string $email) => ['name' => 'Ana', 'email' => $email, 'password' => 'correct-horse'];

    $existing = hashOps(fn () => $this->postJson('/api/v1/auth/register', $body('known@example.com'))->assertStatus(202));
    $new = hashOps(fn () => $this->postJson('/api/v1/auth/register', $body('new@example.com'))->assertStatus(202));

    expect($existing)->toBe($new);
});

it('does the same hashing work on login for a Google-only account as for an unknown email', function () {
    User::factory()->create(['email' => 'g@example.com', 'password' => null]);

    $google = hashOps(fn () => $this->postJson('/api/v1/auth/login', ['email' => 'g@example.com', 'password' => 'wrong-wrong'])->assertStatus(422));
    $unknown = hashOps(fn () => $this->postJson('/api/v1/auth/login', ['email' => 'ghost@example.com', 'password' => 'wrong-wrong'])->assertStatus(422));

    expect($google)->toBe($unknown)->and($unknown)->toBe(1);
});

it('never computes a dummy hash per request: the constant dummy hash is a valid bcrypt hash', function () {
    expect(password_get_info(DummyHash::HASH)['algoName'])->toBe('bcrypt')
        ->and(DummyHash::check('anything'))->toBeFalse();
});

it('queues one entry on every branch of forgot-password and resend, real mail or not', function () {
    Mail::fake();
    Bus::fake();
    User::factory()->create(['email' => 'known@example.com']);

    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'ghost@example.com'])->assertStatus(202);
    Bus::assertDispatchedTimes(DiscardAuthMail::class, 1);

    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'known@example.com'])->assertStatus(202);
    Bus::assertDispatchedTimes(DiscardAuthMail::class, 1);
    expect(Mail::queued(ResetPasswordCodeMail::class))->toHaveCount(1);
});

// ---- 1-4: per-email cap regardless of IP ----------------------------------------------------

it('caps code attempts per email across IPs: the 11th in an hour is 429', function (string $path, array $extra) {
    User::factory()->unverified()->create(['email' => 'victim@example.com']);

    $statuses = [];
    for ($i = 0; $i < 11; $i++) {
        $statuses[] = $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.'.($i + 1)])
            ->postJson($path, ['email' => 'victim@example.com', 'code' => '000000'] + $extra)
            ->getStatusCode();
    }

    expect(array_slice($statuses, 0, 10))->each->toBe(422)->and($statuses[10])->toBe(429);
})->with([
    'verify' => ['/api/v1/auth/email/verify', []],
    'reset' => ['/api/v1/auth/reset-password', ['password' => 'new-password-1']],
]);

it('treats unknown emails exactly like known ones for the per-email code cap', function () {
    $statuses = [];
    for ($i = 0; $i < 11; $i++) {
        $statuses[] = $this->withServerVariables(['REMOTE_ADDR' => '10.0.1.'.($i + 1)])
            ->postJson('/api/v1/auth/email/verify', ['email' => 'ghost@example.com', 'code' => '000000', 'password' => 'correct-horse'])
            ->getStatusCode();
    }

    expect(array_slice($statuses, 0, 10))->each->toBe(422)->and($statuses[10])->toBe(429);
});

it('shares the per-email cap between verify and reset and caps the day at 20', function () {
    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nobody@example.com']);
    for ($i = 0; $i < 5; $i++) {
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.2.'.$i])
            ->postJson('/api/v1/auth/email/verify', ['email' => 'shared@example.com', 'code' => '000000', 'password' => 'correct-horse'])->assertStatus(422);
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.3.'.$i])
            ->postJson('/api/v1/auth/reset-password', ['email' => 'shared@example.com', 'code' => '000000', 'password' => 'new-password-1'])->assertStatus(422);
    }

    $this->withServerVariables(['REMOTE_ADDR' => '10.0.4.1'])
        ->postJson('/api/v1/auth/email/verify', ['email' => 'shared@example.com', 'code' => '000000', 'password' => 'correct-horse'])
        ->assertStatus(429)->assertHeader('Retry-After');

    $this->travel(61)->minutes();
    // Hour bucket is free again; day bucket (20) still counts the 10 used.
    $this->withServerVariables(['REMOTE_ADDR' => '10.0.4.2'])
        ->postJson('/api/v1/auth/email/verify', ['email' => 'shared@example.com', 'code' => '000000', 'password' => 'correct-horse'])->assertStatus(422);
});

it('keeps the 5-attempt burn on a code', function () {
    Mail::fake();
    User::factory()->unverified()->create(['email' => 'ana@example.com']);
    $this->postJson('/api/v1/auth/email/verification-notification', ['email' => 'ana@example.com'])->assertStatus(202);
    $code = AuthHelpers::verifyCode();

    for ($i = 0; $i < 5; $i++) {
        $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $code === '111111' ? '222222' : '111111', 'password' => 'correct-horse'])->assertStatus(422);
    }

    $this->postJson('/api/v1/auth/email/verify', ['email' => 'ana@example.com', 'code' => $code, 'password' => 'correct-horse'])->assertStatus(422);
});

// ---- 1-7: headers and trusted proxies -------------------------------------------------------

it('sends hardening headers and no X-Powered-By on API responses, including errors', function () {
    foreach ([
        $this->getJson('/api/v1/health'),
        $this->getJson('/api/v1/auth/me'),
        $this->postJson('/api/v1/auth/login', []),
        $this->getJson('/api/v1/does-not-exist'),
    ] as $response) {
        $response->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeaderMissing('X-Powered-By');
    }
});

it('marks auth responses no-store', function () {
    User::factory()->create(['email' => 'ana@example.com', 'password' => 'correct-horse']);

    $this->postJson('/api/v1/auth/login', ['email' => 'ana@example.com', 'password' => 'correct-horse'])
        ->assertOk()->assertHeader('Cache-Control', 'no-store, private');
});

it('trusts no proxy by default (TRUSTED_PROXIES empty)', function () {
    expect(config('app.trusted_proxies'))->toBe('');

    $headers = ['REMOTE_ADDR' => '10.9.9.9', 'HTTP_X_FORWARDED_FOR' => '203.0.113.7'];
    $untrusted = Request::create('/', 'GET', [], [], [], $headers);
    expect($untrusted->ip())->toBe('10.9.9.9');
});
