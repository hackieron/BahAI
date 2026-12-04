<?php

namespace App\Services;

use Illuminate\Support\Facades\Hash;

/**
 * A precomputed bcrypt hash (cost 12, of a random never-used string) so "not found" branches can do
 * one real hash check without computing a hash per request. Keep cost equal to BCRYPT_ROUNDS in production.
 */
class DummyHash
{
    public const HASH = '$2y$12$ATnN4KMPxZomKG1dACcasutYY83gPicd5DTkXK.hfcy0ozIIHQOmS';

    /** One bcrypt check against the constant hash. Always false in practice; the result is discarded. */
    public static function check(string $value): bool
    {
        return Hash::check($value, self::HASH);
    }
}
