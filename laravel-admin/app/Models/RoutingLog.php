<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class RoutingLog extends Model
{
    use HasFactory;

    protected $table = 'routing_logs';

    protected $fillable = [
        'tenant_id',
        'waypoints',
        'optimized_route',
        'total_distance',
        'total_duration',
        'courier_id',
    ];

    protected $casts = [
        'waypoints' => 'array',
        'optimized_route' => 'array',
        'total_distance' => 'float',
        'total_duration' => 'float',
        'courier_id' => 'integer',
    ];
}
