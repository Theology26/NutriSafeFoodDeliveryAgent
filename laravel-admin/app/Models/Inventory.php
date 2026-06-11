<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Inventory extends Model
{
    use HasFactory;

    protected $table = 'inventories';

    protected $fillable = [
        'tenant_id',
        'image_path',
        'raw_analysis',
        'detected_items',
    ];

    protected $casts = [
        'detected_items' => 'array',
        'raw_analysis' => 'array',
    ];
}
