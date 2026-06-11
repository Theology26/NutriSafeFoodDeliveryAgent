<?php

namespace App\Filament\Pages;

use Filament\Pages\Dashboard as BaseDashboard;

class Dashboard extends BaseDashboard
{
    protected static ?string $navigationIcon = 'heroicon-o-home';

    protected static string $view = 'filament.pages.dashboard';

    public function getHeading(): string
    {
        return 'NutriSafe SuperAdmin Dashboard';
    }

    public function getSubheading(): ?string
    {
        return 'MBG Smart Logistics Platform — Manage tenants, users, and AI features.';
    }
}
