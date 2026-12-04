<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\AuthTokenResource;
use App\Services\AuthService;

class LoginController extends Controller
{
    public function __invoke(LoginRequest $request, AuthService $auth): AuthTokenResource
    {
        $data = $request->validated();

        return new AuthTokenResource($auth->login($data['email'], $data['password'], $data['device_name'] ?? null));
    }
}
