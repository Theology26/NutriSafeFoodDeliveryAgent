<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Menu extends Model
{
    use HasFactory;

    protected $table = 'menus';

    protected $fillable = [
        'tenant_id',
        'suggested_menu',
        'reasoning',
        'category',
        'epsilon_score',
        'is_active',
        'generated_at',
    ];

    protected $casts = [
        'epsilon_score' => 'float',
        'is_active' => 'boolean',
        'generated_at' => 'datetime',
    ];
}
