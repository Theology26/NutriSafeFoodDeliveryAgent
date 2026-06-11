<?php

namespace App\Http\Middleware;

use Closure;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class BroadcastAuthMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $apiKey = $request->header('X-API-Key') ?? $request->input('api_key');

        if (!$apiKey) {
            return response()->json(['error' => 'Missing X-API-Key'], Response::HTTP_UNAUTHORIZED);
        }

        $tenant = Tenant::where('api_key', $apiKey)->where('is_active', true)->first();

        if (!$tenant) {
            return response()->json(['error' => 'Invalid or inactive API Key'], Response::HTTP_UNAUTHORIZED);
        }

        $request->attributes->set('tenant', $tenant);

        return $next($request);
    }
}
