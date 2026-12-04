<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AcceptedResource extends JsonResource
{
    public function __construct()
    {
        parent::__construct(['status' => 'accepted']);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return ['status' => 'accepted'];
    }
}
