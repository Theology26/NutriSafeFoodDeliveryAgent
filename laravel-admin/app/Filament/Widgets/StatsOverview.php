<?php

namespace App\Filament\Widgets;

use App\Models\Tenant;
use App\Models\User;
use Filament\Widgets\StatsOverviewWidget as BaseWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;

class StatsOverview extends BaseWidget
{
    protected static ?int $sort = 0;

    protected function getStats(): array
    {
        return [
            Stat::make('Total Tenants', Tenant::count())
                ->description('Active SaaS tenants')
                ->descriptionIcon('heroicon-m-building-office-2')
                ->color('primary')
                ->chart([7, 3, 4, 5, 6, 3, 5])
                ->extraAttributes([
                    'class' => 'cursor-pointer',
                ]),

            Stat::make('Active Users', User::count())
                ->description('Across all tenants')
                ->descriptionIcon('heroicon-m-users')
                ->color('success')
                ->chart([3, 5, 7, 8, 6, 8, 9]),

            Stat::make('AI Features Active', Tenant::whereJsonContains('active_features', 'vision_ai')->count())
                ->description('Tenants using Vision AI')
                ->descriptionIcon('heroicon-m-cpu-chip')
                ->color('info')
                ->chart([2, 3, 4, 5, 4, 5, 6]),

            Stat::make('Routing Optimization', Tenant::whereJsonContains('active_features', 'routing_optimization')->count())
                ->description('Tenants using A2C routing')
                ->descriptionIcon('heroicon-m-map')
                ->color('warning')
                ->chart([1, 2, 3, 3, 4, 4, 5]),
        ];
    }
}
