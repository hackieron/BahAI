<?php

namespace App\Services\Google;

use App\Exceptions\ApiException;

interface GoogleIdTokenVerifier
{
    /**
     * Verify signature, audience, issuer, expiry and email_verified.
     *
     * @throws ApiException 422 invalid_google_token when the token is bad,
     *                      503 service_unavailable when Google's keys cannot be fetched
     */
    public function verify(string $idToken): GoogleIdentity;
}
