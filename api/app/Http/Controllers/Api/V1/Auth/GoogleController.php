<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\GoogleSignInRequest;
use App\Http\Requests\Auth\LinkGoogleRequest;
use App\Http\Resources\AuthTokenResource;
use App\Http\Resources\UserResource;
use App\Services\GoogleAuthService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class GoogleController extends Controller
{
    public function signIn(GoogleSignInRequest $request, GoogleAuthService $google): JsonResponse
    {
        $data = $request->validated();
        $result = $google->signIn($data['id_token'], $data['device_name'] ?? null);

        return (new AuthTokenResource($result))->response()->setStatusCode($result['created'] ? 201 : 200);
    }

    public function link(LinkGoogleRequest $request, GoogleAuthService $google): UserResource
    {
        $data = $request->validated();

        return new UserResource($google->link($request->user(), $data['id_token'], $data['password'] ?? null));
    }

    public function unlink(Request $request, GoogleAuthService $google): UserResource
    {
        return new UserResource($google->unlink($request->user()));
    }
}
