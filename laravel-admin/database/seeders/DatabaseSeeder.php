<?php

namespace Database\Seeders;

use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call(TenantSeeder::class);

        $restaurant = Tenant::where('api_key', 'nutri_key_001_restaurant')->first();

        // Global Super Admin (Not tied to any tenant)
        User::updateOrCreate(
            ['email' => 'superadmin@nutrisafe.com'],
            [
                'name' => 'Super Admin',
                'password' => 'superadmin123',
                'tenant_id' => null,
                'role' => 'admin',
            ]
        );

        // Tenant 1 Admin
        User::updateOrCreate(
            ['email' => 'admin@nutrisafe.com'],
            [
                'name' => 'Tenant 1 Admin',
                'password' => 'admin123',
                'tenant_id' => $restaurant->id,
                'role' => 'admin',
            ]
        );

        User::updateOrCreate(
            ['email' => 'kitchen@nutrisafe.com'],
            [
                'name' => 'Kitchen Staff',
                'password' => 'kitchen123',
                'tenant_id' => $restaurant->id,
                'role' => 'kitchen',
            ]
        );

        User::updateOrCreate(
            ['email' => 'courier@nutrisafe.com'],
            [
                'name' => 'Courier A (Eco Rider)',
                'password' => 'courier123',
                'tenant_id' => $restaurant->id,
                'role' => 'courier',
            ]
        );

        User::updateOrCreate(
            ['email' => 'courier2@nutrisafe.com'],
            [
                'name' => 'Courier B (Fast Rider)',
                'password' => 'courier123',
                'tenant_id' => $restaurant->id,
                'role' => 'courier',
            ]
        );

        $catering = Tenant::where('api_key', 'nutri_key_002_catering')->first();
        if ($catering) {
            // Tenant 2 Admin
            User::updateOrCreate(
                ['email' => 'admin2@nutrisafe.com'],
                [
                    'name' => 'Tenant 2 Admin',
                    'password' => 'admin123',
                    'tenant_id' => $catering->id,
                    'role' => 'admin',
                ]
            );

            // Tenant 2 Kitchen
            User::updateOrCreate(
                ['email' => 'kitchen2@nutrisafe.com'],
                [
                    'name' => 'Kitchen Staff 2',
                    'password' => 'kitchen123',
                    'tenant_id' => $catering->id,
                    'role' => 'kitchen',
                ]
            );

            // Tenant 2 Courier
            User::updateOrCreate(
                ['email' => 'courier3@nutrisafe.com'],
                [
                    'name' => 'Courier C (Catering Rider)',
                    'password' => 'courier123',
                    'tenant_id' => $catering->id,
                    'role' => 'courier',
                ]
            );
        }
    }
}
