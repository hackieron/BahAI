<?php

use App\Exceptions\ApiException;
use App\Http\Middleware\EnsureEmailIsVerified;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

// Stack traces must never carry call arguments (passwords, codes, tokens), whatever the php.ini says.
ini_set('zend.exception_ignore_args', '1');

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(SecurityHeaders::class);
        $middleware->alias([
            'verified' => EnsureEmailIsVerified::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Expected business failures are not errors: never reported, so a wrong password or code leaves no log
        // entry. (Validation, auth, authorization, 404 and HTTP exceptions are already ignored by the framework.)
        $exceptions->dontReport([ApiException::class]);
        $exceptions->dontFlash(['code', 'id_token']);

        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson()
        );

        // One error shape for the API: { message, code, errors? } (docs/api-contract.md).
        $error = fn (string $message, string $code, int $status, array $extra = [], array $headers = []): JsonResponse => response()->json(
            ['message' => $message, 'code' => $code] + $extra,
            $status,
            $headers,
        );

        $exceptions->render(function (AuthenticationException $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error('Unauthenticated.', 'unauthenticated', 401);
            }
        });
        $exceptions->render(function (AuthorizationException $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error('This action is unauthorized.', 'forbidden', 403);
            }
        });
        $exceptions->render(function (ValidationException $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error('The given data was invalid.', 'validation_failed', 422, ['errors' => $e->errors()]);
            }
        });
        $exceptions->render(function (ModelNotFoundException|NotFoundHttpException $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error('Not found.', 'not_found', 404);
            }
        });
        $exceptions->render(function (TooManyRequestsHttpException $e, Request $request) use ($error) {
            if ($request->is('api/*')) {
                return $error('Too many requests.', 'too_many_requests', 429, [], $e->getHeaders());
            }
        });
        $exceptions->render(function (HttpExceptionInterface $e, Request $request) use ($error) {
            if (! $request->is('api/*')) {
                return null;
            }

            $status = $e->getStatusCode();
            [$message, $code] = match ($status) {
                400 => ['Bad request.', 'bad_request'],
                405 => ['Method not allowed.', 'method_not_allowed'],
                409 => ['Conflict.', 'conflict'],
                413 => ['Payload too large.', 'payload_too_large'],
                415 => ['Unsupported media type.', 'unsupported_media_type'],
                503 => ['Service unavailable.', 'service_unavailable'],
                default => [$status >= 500 ? 'Server error.' : 'Request failed.', $status >= 500 ? 'server_error' : 'http_error'],
            };

            return $error($message, $code, $status, [], $e->getHeaders());
        });
    })->create();
