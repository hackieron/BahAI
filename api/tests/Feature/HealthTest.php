<?php

use Illuminate\Support\Facades\RateLimiter;

beforeEach(fn () => RateLimiter::clear('health'));

it('returns ok in the data envelope without authentication', function () {
    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertExactJson(['data' => ['status' => 'ok']]);
});

it('throttles the health endpoint with the contract error shape', function () {
    foreach (range(1, 60) as $_) {
        $this->getJson('/api/v1/health')->assertOk();
    }

    $this->getJson('/api/v1/health')
        ->assertStatus(429)
        ->assertHeader('Retry-After')
        ->assertJson(['code' => 'too_many_requests'])
        ->assertJsonStructure(['message', 'code']);
});

it('returns the contract not_found shape for unknown api routes', function () {
    $this->getJson('/api/v1/nope')
        ->assertNotFound()
        ->assertJson(['code' => 'not_found']);
});
