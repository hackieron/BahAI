<?php

use App\Models\EmailCode;
use App\Models\User;
use App\Services\EmailCodeService;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->service = new EmailCodeService;
    $this->user = User::factory()->create();
});

it('generates 6-digit codes and stores only a hash', function () {
    $codes = collect(range(1, 30))->map(fn () => $this->service->issue($this->user, 'verify_email'));

    expect($codes->every(fn ($c) => preg_match('/^\d{6}$/', $c) === 1))->toBeTrue()
        ->and($codes->unique()->count())->toBeGreaterThan(20);

    $row = EmailCode::first();
    expect($row->code_hash)->not->toBe($codes->last())->and(EmailCode::count())->toBe(1);
});

it('keeps leading zeros', function () {
    $codes = collect(range(1, 300))->map(fn () => $this->service->issue($this->user, 'verify_email'));

    expect($codes->every(fn ($c) => strlen($c) === 6))->toBeTrue();
});

it('hides the hash when serialized', function () {
    $this->service->issue($this->user, 'verify_email');

    expect(EmailCode::first()->toArray())->not->toHaveKey('code_hash');
});

it('consumes a right code once', function () {
    $code = $this->service->issue($this->user, 'verify_email');

    expect($this->service->consume($this->user, 'verify_email', $code))->toBeTrue()
        ->and($this->service->consume($this->user, 'verify_email', $code))->toBeFalse()
        ->and(EmailCode::first()->consumed_at)->not->toBeNull();
});

it('counts wrong attempts and burns at 5', function () {
    $code = $this->service->issue($this->user, 'verify_email');
    $bad = $code === '000000' ? '111111' : '000000';

    foreach (range(1, 5) as $_) {
        expect($this->service->consume($this->user, 'verify_email', $bad))->toBeFalse();
    }

    expect(EmailCode::first()->attempts)->toBe(5)
        ->and($this->service->consume($this->user, 'verify_email', $code))->toBeFalse();
});

it('keeps purposes apart and a new code resets attempts', function () {
    $verify = $this->service->issue($this->user, 'verify_email');
    $reset = $this->service->issue($this->user, 'reset_password');

    expect($this->service->consume($this->user, 'reset_password', $verify === $reset ? 'x' : $verify))->toBeFalse();

    $this->service->issue($this->user, 'reset_password');
    expect(EmailCode::where('purpose', 'reset_password')->first()->attempts)->toBe(0)
        ->and(EmailCode::count())->toBe(2);
});

it('expires after 15 minutes', function () {
    $code = $this->service->issue($this->user, 'verify_email');
    $this->travel(15)->minutes();
    $this->travel(1)->seconds();

    expect($this->service->consume($this->user, 'verify_email', $code))->toBeFalse();
});
