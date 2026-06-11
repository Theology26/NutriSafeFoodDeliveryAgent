<?php

namespace Database\Seeders;

use App\Models\Tenant;
use Illuminate\Database\Seeder;

class TenantSeeder extends Seeder
{
    public function run(): void
    {
        Tenant::updateOrCreate(
            ['api_key' => 'nutri_key_001_restaurant'],
            [
                'name' => 'Restaurant Sehat Jaya',
                'domain' => 'sehatjaya.nutrisafe.com',
                'is_active' => true,
                'mysql_credentials' => [
                    'host' => 'db',
                    'port' => '3306',
                    'database' => 'tenant_1',
                    'username' => 'root',
                    'password' => env('MYSQL_ROOT_PASSWORD', 'change_me_in_production'),
                ],
                'active_features' => ['vision_ai', 'nemotron_ai', 'routing_optimization'],
                'branding_config' => [
                    'title' => 'Jaya Nutri-Safe',
                    'primary_color' => '0, 119, 182',
                    'secondary_color' => '0, 180, 216',
                    'glow_color' => '144, 224, 239',
                    'logo_url' => '',
                ],
            ]
        );

        Tenant::updateOrCreate(
            ['api_key' => 'nutri_key_002_catering'],
            [
                'name' => 'Catering Berkah',
                'domain' => 'berkah.nutrisafe.com',
                'is_active' => true,
                'mysql_credentials' => [
                    'host' => 'db',
                    'port' => '3306',
                    'database' => 'tenant_2',
                    'username' => 'root',
                    'password' => env('MYSQL_ROOT_PASSWORD', 'change_me_in_production'),
                ],
                'active_features' => ['vision_ai', 'routing_optimization'],
                'branding_config' => [
                    'title' => 'Berkah Fleet Hub',
                    'primary_color' => '0, 119, 182',
                    'secondary_color' => '0, 180, 216',
                    'glow_color' => '144, 224, 239',
                    'logo_url' => '',
                ],
            ]
        );
    }
}
