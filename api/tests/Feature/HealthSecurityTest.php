<?php

use Illuminate\Support\Facades\RateLimiter;

beforeEach(fn () => RateLimiter::clear('health'));

it('exposes nothing beyond status in the health payload or headers', function () {
    $response = $this->getJson('/api/v1/health')->assertOk();

    expect($response->json())->toBe(['data' => ['status' => 'ok']]);
    expect($response->headers->has('X-Powered-By'))->toBeFalse();
});

it('never leaks stack traces on api 404s even with debug on', function () {
    config(['app.debug' => true]);

    $body = $this->getJson('/api/v1/does-not-exist')->assertNotFound()->getContent();

    expect($body)->not->toContain('trace')
        ->and($body)->not->toContain('vendor/')
        ->and($body)->not->toContain('exception');
});

it('uses the contract error shape and no trace for a wrong method on a known route', function () {
    config(['app.debug' => true]);

    $this->postJson('/api/v1/health')
        ->assertStatus(405)
        ->assertJsonStructure(['message', 'code'])
        ->assertJsonMissingPath('trace');
});

it('does not allow any cross-origin caller (wildcard CORS)', function () {
    $response = $this->withHeaders(['Origin' => 'https://evil.example'])->getJson('/api/v1/health');

    expect($response->headers->get('Access-Control-Allow-Origin'))->not->toBe('*');
});

it('runs the suite on PostgreSQL in CI', function () {
    expect(config('database.default'))->toBe('pgsql');
})->skip(fn () => ! getenv('CI'), 'Only enforced in CI (local default is SQLite).');
