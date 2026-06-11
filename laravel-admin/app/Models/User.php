<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

use Filament\Models\Contracts\FilamentUser;
use Filament\Panel;

class User extends Authenticatable implements FilamentUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'tenant_id',
        'role',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    protected static function booted()
    {
        static::creating(function ($user) {
            // Auto generate email if empty and tenant_id is set
            if (empty($user->email) && $user->tenant_id) {
                $tenant = \App\Models\Tenant::find($user->tenant_id);
                if ($tenant) {
                    $tenantSlug = \Illuminate\Support\Str::slug($tenant->name, '');
                    $userSlug = \Illuminate\Support\Str::slug($user->name, '');
                    $emailHost = !empty($tenant->domain) ? $tenant->domain : "{$tenantSlug}.com";
                    $user->email = "{$userSlug}@{$emailHost}";
                    
                    // Ensure email uniqueness
                    $baseEmail = $user->email;
                    $parts = explode('@', $baseEmail);
                    $prefix = $parts[0];
                    $domain = $parts[1];
                    $counter = 1;
                    while (static::where('email', $user->email)->exists()) {
                        $user->email = "{$prefix}{$counter}@{$domain}";
                        $counter++;
                    }
                }
            }

            // Auto generate default password if empty
            if (empty($user->password)) {
                $user->password = ($user->role ?? 'staff') . '123';
            }
        });
    }

    public function canAccessPanel(Panel $panel): bool
    {
        return str_ends_with($this->email, '@nutrisafe.com');
    }
}
