<?php

namespace App\Services\Google;

use RuntimeException;

/** Internal signal: the token's key id is not in the cached key set. */
class UnknownKey extends RuntimeException {}
