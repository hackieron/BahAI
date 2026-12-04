<?php

namespace App\Services\Google;

/** Verified claims from a Google ID token. */
final readonly class GoogleIdentity
{
    public function __construct(
        public string $sub,
        public string $email,
        public ?string $name,
        public ?string $picture,
    ) {}
}
