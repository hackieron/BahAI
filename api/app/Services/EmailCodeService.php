<?php

namespace App\Services;

use App\Models\EmailCode;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * 6-digit email codes: random, stored hashed, one row per (user, purpose), 15 minutes,
 * burned after 5 wrong attempts. A new code overwrites the old one.
 */
class EmailCodeService
{
    public const TTL_MINUTES = 15;

    public const MAX_ATTEMPTS = 5;

    /** Create (or replace) the code for a user and purpose. Returns the plain code for mailing. */
    public function issue(User $user, string $purpose): string
    {
        $code = $this->generate();

        EmailCode::updateOrCreate(
            ['user_id' => $user->id, 'purpose' => $purpose],
            [
                'code_hash' => Hash::make($code),
                'attempts' => 0,
                'expires_at' => now()->addMinutes(self::TTL_MINUTES),
                'consumed_at' => null,
            ],
        );

        return $code;
    }

    /**
     * Check a code and consume it when right. A wrong guess counts an attempt (persisted).
     * Every failure is the same `false`; callers must answer them identically.
     */
    public function consume(User $user, string $purpose, string $code): bool
    {
        return $this->consumeIf($user, $purpose, $code, fn () => true) === self::OK;
    }

    public const OK = 'ok';

    public const INVALID = 'invalid';

    public const REJECTED = 'rejected';

    /**
     * Like consume(), but a right code is only consumed when $extra() also passes. When it does not,
     * the attempt counts like a wrong guess and the code stays usable (until the attempts run out).
     * Returns OK, INVALID (code wrong/expired/burned/unknown) or REJECTED (code right, $extra failed).
     * $extra runs under the row lock; when the code is not valid, $extra is not called.
     *
     * @param  \Closure(): bool  $extra
     */
    public function consumeIf(User $user, string $purpose, string $code, \Closure $extra): string
    {
        return DB::transaction(function () use ($user, $purpose, $code, $extra): string {
            $row = EmailCode::query()
                ->where('user_id', $user->id)
                ->where('purpose', $purpose)
                ->lockForUpdate()
                ->first();

            if ($row === null
                || $row->consumed_at !== null
                || $row->expires_at->isPast()
                || $row->attempts >= self::MAX_ATTEMPTS) {
                $this->spendTime();

                return self::INVALID;
            }

            if (! Hash::check($code, $row->code_hash)) {
                $row->increment('attempts');

                return self::INVALID;
            }

            if (! $extra()) {
                $row->increment('attempts');

                return self::REJECTED;
            }

            $row->forceFill(['consumed_at' => now()])->save();

            return self::OK;
        });
    }

    public function forget(User $user, string $purpose): void
    {
        EmailCode::where('user_id', $user->id)->where('purpose', $purpose)->delete();
    }

    /** One hash check, same cost as checking a real code, so unknown emails take as long as known ones. */
    public function spendTime(): void
    {
        DummyHash::check('000000');
    }

    /** One hash make, same cost as issuing a real code (hash only, nothing stored). */
    public function spendIssueTime(): void
    {
        Hash::make($this->generate());
    }

    private function generate(): string
    {
        return str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    }
}
