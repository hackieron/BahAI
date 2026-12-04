<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Minimal hardening headers for a JSON API, and no PHP version disclosure. */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Referrer-Policy', 'no-referrer');
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->remove('X-Powered-By');

        // Token and code responses must never be cached by a client or proxy.
        if ($request->is('api/v1/auth/*')) {
            $response->headers->set('Cache-Control', 'no-store, private');
        }

        // expose_php=Off belongs in the PHP ini; this removes the header the SAPI already queued.
        if (! headers_sent()) {
            header_remove('X-Powered-By');
        }

        return $response;
    }
}
