<?php

namespace App\Providers\Filament;

use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Pages;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Support\Colors\Color;
use Filament\Widgets;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\AuthenticateSession;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\View\Middleware\ShareErrorsFromSession;

class AdminPanelProvider extends PanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $panel
            ->default()
            ->id('admin')
            ->path('admin')
            ->login()
            ->brandName('NutriSafe SuperAdmin')
            ->favicon(asset('images/favicon.svg'))
            ->colors([
                'primary' => Color::Blue,
                'danger' => Color::Rose,
                'gray' => Color::Slate,
                'info' => Color::Blue,
                'success' => Color::Emerald,
                'warning' => Color::Amber,
            ])
            ->font('Inter')
            ->topNavigation()
            ->sidebarCollapsibleOnDesktop()
            ->navigationGroups([
                \Filament\Navigation\NavigationGroup::make()
                    ->label('Dashboard')
                    ->icon('heroicon-o-home'),
                \Filament\Navigation\NavigationGroup::make()
                    ->label('Management')
                    ->icon('heroicon-o-cog-6-tooth'),
            ])
            ->discoverResources(in: app_path('Filament/Resources'), for: 'App\\Filament\\Resources')
            ->discoverPages(in: app_path('Filament/Pages'), for: 'App\\Filament\\Pages')
            ->pages([
                Pages\Dashboard::class,
            ])
            ->discoverWidgets(in: app_path('Filament/Widgets'), for: 'App\\Filament\\Widgets')
            ->widgets([
                Widgets\AccountWidget::class,
                Widgets\FilamentInfoWidget::class,
                \App\Filament\Widgets\StatsOverview::class,
            ])
            ->middleware([
                EncryptCookies::class,
                AddQueuedCookiesToResponse::class,
                StartSession::class,
                AuthenticateSession::class,
                ShareErrorsFromSession::class,
                VerifyCsrfToken::class,
                SubstituteBindings::class,
                DisableBladeIconComponents::class,
                DispatchServingFilamentEvent::class,
            ])
            ->renderHook(
                'body.start',
                fn () => '<style>
                    /* === NutriSafe Force Light Mode Text Fix === */
                    :root {
                        color-scheme: light !important;
                    }

                    body, .fi-body {
                        background: #FAFAF5 !important;
                        color: #1E293B !important;
                    }

                    /* Force all text visible */
                    .fi-main, .fi-simple-page, .fi-sidebar,
                    .fi-main-content, .fi-page, .fi-page-content,
                    h1, h2, h3, h4, h5, h6, p, span, label, a, li, td, th,
                    .fi-section, .fi-card, .fi-widget,
                    .fi-wi-stats-overview-stat-label,
                    .fi-wi-stats-overview-stat-description,
                    .fi-wi-stats-overview-stat-extra-description,
                    .fi-ta-cell, .fi-ta-header-cell,
                    .fi-sidebar-nav-item-label,
                    .fi-sidebar-group-label,
                    .fi-topbar-brand-name,
                    .text-sm, .text-xs, .text-lg, .text-xl, .text-2xl,
                    .fi-fo-field-wrapper-label,
                    .fi-fo-field-wrapper-hint,
                    .filament-badge,
                    .fi-info-item-label,
                    .fi-info-item-value,
                    .fi-section-header-heading,
                    .fi-section-header-description {
                        color: #1E293B !important;
                    }

                    /* Sidebar text */
                    .fi-sidebar-nav-item {
                        color: #475569 !important;
                    }
                    .fi-sidebar-nav-item:hover {
                        color: #0077B6 !important;
                        background: #F0F9FF !important;
                    }
                    .fi-sidebar-nav-item-active,
                    .fi-sidebar-nav-item-active * {
                        color: #0077B6 !important;
                    }
                    .fi-sidebar-group-label {
                        color: #94A3B8 !important;
                    }

                    /* Cards white background */
                    .fi-section, .fi-card, .fi-widget,
                    .fi-wi-stats-overview-stat {
                        background: #FFFFFF !important;
                        border: 1px solid #E2E8F0 !important;
                    }

                    /* Table text */
                    .fi-ta-cell, .fi-ta-header-cell, .fi-ta-header-cell-label {
                        color: #1E293B !important;
                    }
                    .fi-ta-row:hover {
                        background: #F8FAFC !important;
                    }

                    /* Form labels and inputs */
                    .fi-fo-field-wrapper-label {
                        color: #334155 !important;
                        font-weight: 600 !important;
                    }
                    .fi-fo-field-wrapper-hint {
                        color: #64748B !important;
                    }
                    input, select, textarea,
                    .fi-input, .fi-select-input {
                        color: #1E293B !important;
                        background: #FFFFFF !important;
                    }
                    input::placeholder, textarea::placeholder {
                        color: #94A3B8 !important;
                    }

                    /* Login page */
                    .fi-simple-page {
                        background: #FAFAF5 !important;
                    }
                    .fi-simple-page .fi-card,
                    .fi-simple-page form,
                    .fi-simple-page label,
                    .fi-simple-page h2,
                    .fi-simple-page p,
                    .fi-simple-page span,
                    .fi-simple-page a {
                        color: #1E293B !important;
                    }

                    /* Topbar */
                    .fi-topbar {
                        background: #FFFFFF !important;
                        border-bottom: 1px solid #E2E8F0 !important;
                    }
                    .fi-topbar-brand-name {
                        color: #1E293B !important;
                    }

                    /* Primary buttons stay white text */
                    .fi-btn-primary,
                    .fi-btn-primary * {
                        color: #FFFFFF !important;
                    }

                    /* Pagination */
                    .fi-pagination-item {
                        color: #475569 !important;
                    }
                    .fi-pagination-item-active {
                        background: #0077B6 !important;
                        color: #FFFFFF !important;
                    }

                    /* Dropdown text */
                    .fi-dropdown-list-item-label {
                        color: #1E293B !important;
                    }

                    /* Modal text */
                    .fi-modal * {
                        color: #1E293B !important;
                    }
                    .fi-modal-heading {
                        color: #0F172A !important;
                    }

                    /* Notification text */
                    .fi-no-notification * {
                        color: #1E293B !important;
                    }

                    /* Stat values */
                    .fi-wi-stats-overview-stat-description {
                        color: #64748B !important;
                    }
                    .fi-wi-stats-overview-stat-extra-description {
                        color: #64748B !important;
                    }

                    /* Badge text override */
                    .fi-badge * {
                        color: inherit !important;
                    }

                    /* Breadcrumb */
                    .fi-breadcrumbs-item-label {
                        color: #475569 !important;
                    }

                    /* Action buttons */
                    .fi-ac-fi-actions-group .fi-btn-label {
                        color: #1E293B !important;
                    }

                    /* Ensure table action dropdown text is visible */
                    .fi-ta-actions .fi-dropdown-list * {
                        color: #1E293B !important;
                    }
                </style>',
            )
            ->authMiddleware([
                Authenticate::class,
            ]);
    }
}
