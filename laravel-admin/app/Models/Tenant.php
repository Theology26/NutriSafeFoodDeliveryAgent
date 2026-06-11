<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Tenant extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'domain',
        'api_key',
        'mysql_credentials',
        'active_features',
        'branding_config',
        'is_active',
    ];

    protected $casts = [
        'mysql_credentials' => 'array',
        'active_features' => 'array',
        'branding_config' => 'array',
        'is_active' => 'boolean',
    ];

    public function users()
    {
        return $this->hasMany(User::class);
    }

    protected static function booted()
    {
        static::creating(function ($tenant) {
            $creds = $tenant->mysql_credentials ?? [];
            if (empty($creds['database'])) {
                $slug = \Illuminate\Support\Str::slug($tenant->name, '_');
                $creds['database'] = 'tenant_' . $slug;
            }
            if (empty($creds['host'])) {
                $creds['host'] = 'db';
            }
            if (empty($creds['port'])) {
                $creds['port'] = '3306';
            }
            if (empty($creds['username'])) {
                $creds['username'] = 'root';
            }
            if (empty($creds['password'])) {
                $creds['password'] = env('MYSQL_ROOT_PASSWORD', 'change_me_in_production');
            }
            $tenant->mysql_credentials = $creds;
        });

        static::created(function ($tenant) {
            // 1. Create MySQL database dynamically
            try {
                $creds = $tenant->mysql_credentials;
                $host = $creds['host'] ?? 'db';
                $port = $creds['port'] ?? '3306';
                $username = $creds['username'] ?? 'root';
                $password = $creds['password'] ?? '';
                $database = $creds['database'] ?? '';

                if (env('RUNNING_IN_DOCKER') === 'true') {
                    if ($host === '127.0.0.1' || $host === 'localhost') {
                        $host = 'db';
                    }
                }

                $dsn = "mysql:host={$host};port={$port};charset=utf8mb4";
                $pdo = new \PDO($dsn, $username, $password, [
                    \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION
                ]);
                $pdo->exec("CREATE DATABASE IF NOT EXISTS `{$database}`");
            } catch (\Exception $e) {
                \Log::error("Failed to auto-create database for tenant {$tenant->name}: " . $e->getMessage());
            }

            // 2. Auto generate custom emails and passwords for Admin, Kitchen, and Courier
            $slug = \Illuminate\Support\Str::slug($tenant->name, ''); // e.g. "cateringberkah"
            $emailHost = !empty($tenant->domain) ? $tenant->domain : "{$slug}.com";

            // Create Admin User
            \App\Models\User::create([
                'name' => $tenant->name . ' Admin',
                'email' => "admin@{$emailHost}",
                'password' => 'admin123',
                'tenant_id' => $tenant->id,
                'role' => 'admin',
            ]);

            // Create Kitchen Staff User
            \App\Models\User::create([
                'name' => $tenant->name . ' Kitchen',
                'email' => "kitchen@{$emailHost}",
                'password' => 'kitchen123',
                'tenant_id' => $tenant->id,
                'role' => 'kitchen',
            ]);

            // Create Courier User
            \App\Models\User::create([
                'name' => $tenant->name . ' Courier',
                'email' => "courier@{$emailHost}",
                'password' => 'courier123',
                'tenant_id' => $tenant->id,
                'role' => 'courier',
            ]);
        });
    }
}
