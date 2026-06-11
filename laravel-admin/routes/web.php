<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\DB;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/__debugenv', function () {
    return response()->json([
        'config_default' => config('database.default'),
        'connection_name' => DB::connection()->getName(),
        'env_DB_CONNECTION' => env('DB_CONNECTION'),
        'getenv_DB_CONNECTION' => getenv('DB_CONNECTION'),
        'config_cached' => app()->configurationIsCached(),
    ]);
});
