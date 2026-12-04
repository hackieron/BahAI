<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * A business-rule failure rendered in the contract error shape { message, code }.
 */
class ApiException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly string $errorCode,
        public readonly int $status,
    ) {
        parent::__construct($message);
    }

    public static function invalidCredentials(): self
    {
        return new self('These credentials do not match our records.', 'invalid_credentials', 422);
    }

    public static function invalidCode(): self
    {
        return new self('The code is invalid or has expired.', 'invalid_code', 422);
    }

    public static function invalidGoogleToken(): self
    {
        return new self('The Google sign-in token is not valid.', 'invalid_google_token', 422);
    }

    public static function googleUnavailable(): self
    {
        return new self('Google sign-in is temporarily unavailable.', 'service_unavailable', 503);
    }

    public static function emailUnverified(): self
    {
        return new self('Your email address is not verified.', 'email_unverified', 403);
    }

    public static function accountExists(): self
    {
        return new self('An account with this email already exists.', 'account_exists', 409);
    }

    public static function googleAlreadyLinked(): self
    {
        return new self('This Google account is already linked.', 'google_already_linked', 409);
    }

    public static function cannotUnlink(): self
    {
        return new self('Set a password before unlinking Google.', 'cannot_unlink', 409);
    }

    public function render(): JsonResponse
    {
        return response()->json(['message' => $this->getMessage(), 'code' => $this->errorCode], $this->status);
    }
}
