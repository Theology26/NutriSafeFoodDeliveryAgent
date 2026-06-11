<?php

namespace App\Http\Middleware;

use Closure;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Config;
use Symfony\Component\HttpFoundation\Response;

class LaravelTenantAuthMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $apiKey = $request->header('X-API-Key');

        if (!$apiKey) {
            return response()->json(['error' => 'Missing X-API-Key header'], Response::HTTP_UNAUTHORIZED);
        }

        $tenant = Tenant::where('api_key', $apiKey)->where('is_active', true)->first();

        if (!$tenant) {
            return response()->json(['error' => 'Invalid or inactive API Key'], Response::HTTP_UNAUTHORIZED);
        }

        $creds = $tenant->mysql_credentials;
        
        $host = $creds['host'];
        $password = $creds['password'];
        
        if (env('RUNNING_IN_DOCKER') === 'true') { // FIX #2: env() returns string, not boolean
            if ($host === '127.0.0.1' || $host === 'localhost') {
                $host = 'db';
            }
        } else {
            // Local host execution fallback for Laragon
            if ($host === 'db') {
                $host = '127.0.0.1';
            }
            if ($creds['username'] === 'root' && in_array($password, ['root', 'change_me_in_production', 'changeme_in_production'])) {
                $password = '';
            }
        }

        Config::set('database.connections.tenant', [
            'driver' => 'mysql',
            'url' => null,
            'host' => $host,
            'port' => $creds['port'] ?? '3306',
            'database' => $creds['database'],
            'username' => $creds['username'],
            'password' => $password,
            'charset' => 'utf8mb4',
            'collation' => 'utf8mb4_unicode_ci',
            'prefix' => '',
            'prefix_indexes' => true,
            'strict' => true,
            'engine' => null,
            'options' => extension_loaded('pdo_mysql') ? array_filter([
                \PDO::MYSQL_ATTR_SSL_CA => env('MYSQL_ATTR_SSL_CA'),
            ]) : [],
        ]);

        DB::purge('tenant');
        DB::setDefaultConnection('tenant');

        $request->attributes->set('tenant', $tenant);

        return $next($request);
    }
}
