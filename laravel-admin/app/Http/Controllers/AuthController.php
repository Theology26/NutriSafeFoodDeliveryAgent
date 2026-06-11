<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use App\Models\User;

class AuthController extends Controller
{
    /**
     * Login via Email & Password.
     * Returns the tenant api_key associated with the user, for use by
     * golang-api / vue-dashboard / mobile-app to bootstrap the session.
     */
    public function login(Request $request)
    {
        $request->validate([
            'email'    => 'required|email',
            'password' => 'required|string',
        ]);

        $user = User::where('email', $request->email)
            ->with('tenant')
            ->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            return response()->json(['error' => 'Invalid email or password'], 401);
        }

        if (!$user->tenant || !$user->tenant->is_active) {
            return response()->json(['error' => 'Tenant not found or inactive'], 403);
        }

        // DYNAMIC IP: bangun api_url dari host request yang masuk
        // Jika request dari localhost → http://localhost:8080
        // Jika request dari 192.168.1.5 → http://192.168.1.5:8080
        $goApiPort = env('GO_GATEWAY_PORT', '8080');
        $requestHost = $request->getHost();
        $dynamicApiUrl = "http://{$requestHost}:{$goApiPort}";

        return response()->json([
            'api_key'     => $user->tenant->api_key,
            'tenant_name' => $user->tenant->name,
            'api_url'     => $dynamicApiUrl,
            'user'        => [
                'id'    => $user->id,
                'name'  => $user->name,
                'email' => $user->email,
                'role'  => $user->role ?? 'admin',
            ],
        ]);
    }
}
