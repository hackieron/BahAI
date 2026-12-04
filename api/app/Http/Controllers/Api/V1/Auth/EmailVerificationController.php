<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\EmailOnlyRequest;
use App\Http\Requests\Auth\VerifyEmailRequest;
use App\Http\Resources\AcceptedResource;
use App\Http\Resources\AuthTokenResource;
use App\Services\AuthService;
use Illuminate\Http\JsonResponse;

class EmailVerificationController extends Controller
{
    public function verify(VerifyEmailRequest $request, AuthService $auth): AuthTokenResource
    {
        $data = $request->validated();

        return new AuthTokenResource($auth->verifyEmail($data['email'], $data['code'], $data['password'], $data['device_name'] ?? null));
    }

    public function resend(EmailOnlyRequest $request, AuthService $auth): JsonResponse
    {
        $auth->resendVerification($request->validated('email'));

        return (new AcceptedResource)->response()->setStatusCode(202);
    }
}
