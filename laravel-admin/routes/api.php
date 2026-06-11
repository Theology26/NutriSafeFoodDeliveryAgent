<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\TenantApiController;
use App\Http\Controllers\AuthController;

Route::post('/tenants/verify', [TenantApiController::class, 'verify']);

// Public Email/Password login — returns the tenant api_key for the user.
Route::post('/auth/login', [AuthController::class, 'login']);

Route::middleware(\App\Http\Middleware\LaravelTenantAuthMiddleware::class)->group(function () {
    Route::get('/tenant/data', [TenantApiController::class, 'getTenantData']);
    Route::post('/chat/broadcast', [\App\Http\Controllers\ChatController::class, 'broadcastMessage']);
    Route::post('/routing/log', [TenantApiController::class, 'logRoute']);
    Route::get('/routing/log/latest', [TenantApiController::class, 'getLatestRoute']);
    Route::get('/couriers', [TenantApiController::class, 'getCouriers']);
    Route::get('/menu/active', [TenantApiController::class, 'getActiveMenu']);
    Route::post('/menu/active', [TenantApiController::class, 'saveActiveMenu']);
});

// Broadcast authorization route mapped under broadcast auth middleware (prevents SQLite corruptions)
\Illuminate\Support\Facades\Broadcast::routes(['middleware' => [\App\Http\Middleware\BroadcastAuthMiddleware::class]]);

