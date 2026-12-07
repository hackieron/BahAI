<?php

namespace App\Providers;

use App\Services\Google\GoogleIdTokenVerifier;
use App\Services\Google\JwksGoogleIdTokenVerifier;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(GoogleIdTokenVerifier::class, JwksGoogleIdTokenVerifier::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // TRUSTED_PROXIES: empty = trust none; '*' or a comma-separated IP/CIDR list of the real proxies.
        $proxies = config('app.trusted_proxies');
        if ($proxies !== null && $proxies !== '') {
            TrustProxies::at($proxies === '*' ? '*' : array_values(array_filter(array_map('trim', explode(',', $proxies)))));
        }

        RateLimiter::for('health', fn (Request $request) => Limit::perMinute(60)->by($request->ip()));

        RateLimiter::for('auth-login', fn (Request $request) => [
            Limit::perMinute(5)->by('email-ip:'.$this->email($request).'|'.$request->ip()),
            Limit::perMinute(30)->by('ip:'.$request->ip()),
        ]);

        RateLimiter::for('auth-register', fn (Request $request) => Limit::perMinute(5)->by('ip:'.$request->ip()));

        RateLimiter::for('auth-mail', fn (Request $request) => [
            Limit::perMinute(3)->by('email:'.$this->email($request)),
            Limit::perMinute(10)->by('ip:'.$request->ip()),
        ]);

        // Code guessing: per (email, IP) and per IP, plus a cap per email whatever the IP, so rotating IPs or
        // requesting fresh codes cannot widen the guess budget. Shared by verify and reset.
        RateLimiter::for('auth-code', function (Request $request) {
            $email = $this->email($request);
            $limits = [
                Limit::perMinute(10)->by('email-ip:'.$email.'|'.$request->ip()),
                Limit::perMinute(30)->by('ip:'.$request->ip()),
            ];

            if ($email !== '') {
                $limits[] = Limit::perHour(10)->by('email-hour:'.$email);
                $limits[] = Limit::perDay(20)->by('email-day:'.$email);
            }

            return $limits;
        });

        RateLimiter::for('auth-google', fn (Request $request) => Limit::perMinute(10)->by('ip:'.$request->ip()));
    }

    private function email(Request $request): string
    {
        $email = $request->input('email');

        return is_string($email) ? mb_strtolower(trim($email)) : '';
    }
}
