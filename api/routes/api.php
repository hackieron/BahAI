<?php

use App\Http\Controllers\Api\V1\Auth\EmailVerificationController;
use App\Http\Controllers\Api\V1\Auth\GoogleController;
use App\Http\Controllers\Api\V1\Auth\LoginController;
use App\Http\Controllers\Api\V1\Auth\PasswordResetController;
use App\Http\Controllers\Api\V1\Auth\RegisterController;
use App\Http\Controllers\Api\V1\Auth\SessionController;
use App\Http\Controllers\Api\V1\HealthController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', HealthController::class)
        ->middleware('throttle:health')
        ->name('health');

    // Public auth endpoints (phase 1). Rate limiters are defined in AppServiceProvider.
    Route::prefix('auth')->group(function () {
        Route::post('/register', RegisterController::class)->middleware('throttle:auth-register');
        Route::post('/email/verify', [EmailVerificationController::class, 'verify'])->middleware('throttle:auth-code');
        Route::post('/email/verification-notification', [EmailVerificationController::class, 'resend'])->middleware('throttle:auth-mail');
        Route::post('/login', LoginController::class)->middleware('throttle:auth-login');
        Route::post('/google', [GoogleController::class, 'signIn'])->middleware('throttle:auth-google');
        Route::post('/forgot-password', [PasswordResetController::class, 'forgot'])->middleware('throttle:auth-mail');
        Route::post('/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:auth-code');
    });

    // Signed in, unverified allowed: the app needs these to reach the verify screen and to sign out.
    Route::middleware('auth:sanctum')->prefix('auth')->group(function () {
        Route::get('/me', [SessionController::class, 'me']);
        Route::post('/logout', [SessionController::class, 'logout']);
    });

    // Signed in AND email verified. Every future authenticated route (phase 2+) goes in this group.
    Route::middleware(['auth:sanctum', 'verified'])->group(function () {
        Route::prefix('auth/google/link')->group(function () {
            Route::post('/', [GoogleController::class, 'link'])->middleware('throttle:auth-google');
            Route::delete('/', [GoogleController::class, 'unlink']);
        });
    });
});
