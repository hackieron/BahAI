<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\EmailOnlyRequest;
use App\Http\Requests\Auth\ResetPasswordRequest;
use App\Http\Resources\AcceptedResource;
use App\Http\Resources\AuthTokenResource;
use App\Services\AuthService;
use Illuminate\Http\JsonResponse;

class PasswordResetController extends Controller
{
    public function forgot(EmailOnlyRequest $request, AuthService $auth): JsonResponse
    {
        $auth->forgotPassword($request->validated('email'));

        return (new AcceptedResource)->response()->setStatusCode(202);
    }

    public function reset(ResetPasswordRequest $request, AuthService $auth): AuthTokenResource
    {
        $data = $request->validated();

        return new AuthTokenResource(
            $auth->resetPassword($data['email'], $data['code'], $data['password'], $data['device_name'] ?? null)
        );
    }
}
