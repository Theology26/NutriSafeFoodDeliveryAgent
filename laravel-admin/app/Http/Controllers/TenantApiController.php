<?php

namespace App\Http\Controllers;

use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class TenantApiController extends Controller
{
    /**
     * Verifies the tenant API key (used by the Golang API gateway).
     * Runs on the central SQLite database.
     */
    public function verify(Request $request)
    {
        $apiKey = $request->header('X-API-Key');

        if (!$apiKey) {
            return response()->json(['error' => 'Missing X-API-Key header'], Response::HTTP_UNAUTHORIZED);
        }

        $tenant = Tenant::where('api_key', $apiKey)
            ->where('is_active', true)
            ->first();

        if (!$tenant) {
            return response()->json(['error' => 'Invalid or inactive API Key'], Response::HTTP_UNAUTHORIZED);
        }

        return response()->json([
            'id'                => $tenant->id,
            'name'              => $tenant->name,
            'domain'            => $tenant->domain,
            'active_features'   => $tenant->active_features,
            'mysql_credentials' => $tenant->mysql_credentials,
            'branding_config'   => $tenant->branding_config,
        ]);
    }

    /**
     * Returns statistics/records from the tenant's specific MySQL database.
     * Runs on the dynamic MySQL connection set by LaravelTenantAuthMiddleware.
     */
    public function getTenantData(Request $request)
    {
        $tenant = $request->attributes->get('tenant');
        
        try {
            // Count records in tenant-specific database to verify the connection is active
            $inventoryCount = DB::table('inventories')->count();
            $menuCount = DB::table('menus')->count();
            $routeCount = DB::table('routing_logs')->count();
            
            $recentMenus = DB::table('menus')->orderBy('created_at', 'desc')->limit(5)->get();
            
            return response()->json([
                'success' => true,
                'tenant_name' => $tenant->name,
                'connection_status' => 'connected_to_mysql_tenant_db',
                'stats' => [
                    'total_scans' => $inventoryCount,
                    'total_menu_suggestions' => $menuCount,
                    'total_routing_runs' => $routeCount,
                ],
                'recent_menus' => $recentMenus,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'tenant_name' => $tenant->name,
                'connection_status' => 'failed_to_connect_mysql',
                'error' => $e->getMessage()
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    public function logRoute(Request $request)
    {
        $tenant = $request->attributes->get('tenant');
        
        $request->validate([
            'waypoints' => 'required|array',
            'optimized_route' => 'required|array',
        ]);

        $log = \App\Models\RoutingLog::create([
            'tenant_id' => $tenant->id,
            'waypoints' => $request->waypoints,
            'optimized_route' => $request->optimized_route,
            'total_distance' => $request->total_distance ?? 0.0,
            'total_duration' => $request->total_duration ?? 0.0,
            'courier_id' => $request->courier_id,
        ]);

        return response()->json([
            'success' => true,
            'route_log_id' => $log->id,
            'message' => 'Active route successfully saved to tenant database.'
        ]);
    }

    public function getLatestRoute(Request $request)
    {
        $tenant = $request->attributes->get('tenant');
        
        $query = \App\Models\RoutingLog::where('tenant_id', $tenant->id);
        
        if ($request->has('courier_id') && $request->courier_id) {
            $query->where('courier_id', $request->courier_id);
        }
        
        $log = $query->orderBy('created_at', 'desc')->first();

        if (!$log) {
            return response()->json([
                'success' => false,
                'message' => 'No routing logs found for this tenant.'
            ], 404);
        }

        return response()->json([
            'success' => true,
            'route' => $log
        ]);
    }

    public function getCouriers(Request $request)
    {
        $tenant = $request->attributes->get('tenant');
        $couriers = \App\Models\User::on('sqlite')->where('tenant_id', $tenant->id)
            ->where('role', 'courier')
            ->select('id', 'name', 'email')
            ->get();
        return response()->json($couriers);
    }

    public function getActiveMenu(Request $request)
    {
        $tenant = $request->attributes->get('tenant');
        $menu = \App\Models\Menu::where('tenant_id', $tenant->id)
            ->where('is_active', true)
            ->orderBy('created_at', 'desc')
            ->first();
            
        if (!$menu) {
            return response()->json([
                'success' => false,
                'message' => 'No active menu found.'
            ], 404);
        }
        
        return response()->json([
            'success' => true,
            'menu' => $menu
        ]);
    }

    public function saveActiveMenu(Request $request)
    {
        $tenant = $request->attributes->get('tenant');
        
        $request->validate([
            'suggested_menu' => 'required|string',
            'category' => 'required|string',
            'epsilon_score' => 'required|numeric',
        ]);
        
        // Deactivate previous active menus
        \App\Models\Menu::where('tenant_id', $tenant->id)
            ->update(['is_active' => false]);
            
        $menu = \App\Models\Menu::create([
            'tenant_id' => $tenant->id,
            'suggested_menu' => $request->suggested_menu,
            'reasoning' => $request->reasoning ?? '',
            'category' => $request->category,
            'epsilon_score' => $request->epsilon_score,
            'is_active' => true,
            'generated_at' => now(),
        ]);
        
        return response()->json([
            'success' => true,
            'menu' => $menu,
            'message' => 'Active menu saved successfully.'
        ]);
    }
}
