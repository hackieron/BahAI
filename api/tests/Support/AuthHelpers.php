<?php

namespace Tests\Support;

use App\Mail\ResetPasswordCodeMail;
use App\Mail\VerifyEmailCodeMail;
use Illuminate\Support\Facades\Mail;

class AuthHelpers
{
    /** The plain code from the last queued verification mail. */
    public static function verifyCode(): string
    {
        return Mail::queued(VerifyEmailCodeMail::class)->last()->code;
    }

    /** The plain code from the last queued reset mail. */
    public static function resetCode(): string
    {
        return Mail::queued(ResetPasswordCodeMail::class)->last()->code;
    }

    /** Keys a User resource may expose; nothing else may appear. */
    public const USER_KEYS = [
        'id', 'name', 'email', 'email_verified', 'has_password', 'google_linked',
        'avatar_url', 'timezone', 'created_at',
    ];
}
