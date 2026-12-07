<?php

use App\Models\EmailCode;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

it('uses ULID ids for users and token owners', function () {
    $user = User::factory()->create();
    $token = $user->createToken('t');

    expect(Str::isUlid($user->id))->toBeTrue()
        ->and($token->accessToken->tokenable_id)->toBe($user->id)
        ->and(Schema::hasTable('password_reset_tokens'))->toBeFalse()
        ->and(Schema::hasTable('email_codes'))->toBeTrue();
});

it('enforces one code row per user and purpose', function () {
    $user = User::factory()->create();
    $row = ['user_id' => $user->id, 'purpose' => 'verify_email', 'code_hash' => 'x', 'expires_at' => now()];
    EmailCode::create($row);

    expect(fn () => EmailCode::create($row))->toThrow(UniqueConstraintViolationException::class);
});

it('does not let input set verification or google fields through mass assignment', function () {
    $user = new User(['name' => 'A', 'email' => 'a@b.co', 'email_verified_at' => now(), 'google_sub' => 'x', 'avatar_url' => 'y']);

    expect($user->email_verified_at)->toBeNull()->and($user->google_sub)->toBeNull()->and($user->avatar_url)->toBeNull();
});

it('schedules the daily Sanctum token prune', function () {
    Artisan::call('schedule:list');

    expect(Artisan::output())->toContain('sanctum:prune-expired');
});

it('prunes expired tokens', function () {
    $user = User::factory()->create();
    $user->createToken('old', ['*'], now()->subDays(3));
    $user->createToken('fresh', ['*'], now()->addDays(3));

    Artisan::call('sanctum:prune-expired', ['--hours' => 24]);

    expect($user->tokens()->pluck('name')->all())->toBe(['fresh']);
});
