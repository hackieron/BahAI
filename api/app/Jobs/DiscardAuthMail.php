<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Does nothing. Pushed where no real mail is sent (unknown email, already verified) so every
 * branch of a public auth endpoint writes one queue entry and takes the same time.
 */
class DiscardAuthMail implements ShouldQueue
{
    use Queueable;

    public function handle(): void {}
}
