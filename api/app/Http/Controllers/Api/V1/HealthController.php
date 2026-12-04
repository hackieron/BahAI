<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\HealthResource;

class HealthController extends Controller
{
    public function __invoke(): HealthResource
    {
        return new HealthResource(['status' => 'ok']);
    }
}
