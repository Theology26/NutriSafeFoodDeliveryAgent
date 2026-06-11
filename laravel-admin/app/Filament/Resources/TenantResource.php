<?php

namespace App\Filament\Resources;

use App\Filament\Resources\TenantResource\Pages;
use App\Models\Tenant;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Support\Str;

class TenantResource extends Resource
{
    protected static ?string $model = Tenant::class;

    protected static ?string $navigationIcon = 'heroicon-o-rectangle-stack';

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Section::make('General Information')
                    ->schema([
                        Forms\Components\TextInput::make('name')
                            ->required()
                            ->maxLength(255),
                        Forms\Components\TextInput::make('domain')
                            ->required()
                            ->unique(ignoreRecord: true)
                            ->maxLength(255),
                        Forms\Components\TextInput::make('api_key')
                            ->required()
                            ->unique(ignoreRecord: true)
                            ->default(fn () => 'nutri_key_' . Str::random(16))
                            ->maxLength(255),
                        // FIX #6: Tambahkan toggle is_active agar tenant bisa diaktifkan/dinonaktifkan
                        Forms\Components\Toggle::make('is_active')
                            ->label('Aktif')
                            ->helperText('Nonaktifkan untuk memblokir semua login ke tenant ini')
                            ->default(true)
                            ->required(),
                    ])->columns(3),

                Forms\Components\Section::make('MySQL Connection Credentials')
                    ->description('Configuration for the tenant\'s dedicated MySQL database. Leave blank to auto-create database and use default settings.')
                    ->schema([
                        Forms\Components\TextInput::make('mysql_credentials.host')
                            ->default('db')
                            ->helperText('Default: db'),
                        Forms\Components\TextInput::make('mysql_credentials.port')
                            ->default('3306')
                            ->helperText('Default: 3306'),
                        Forms\Components\TextInput::make('mysql_credentials.database')
                            ->placeholder('e.g. tenant_db_name')
                            ->helperText('Kosongkan untuk otomatis generate (tenant_[slug_nama])'),
                        Forms\Components\TextInput::make('mysql_credentials.username')
                            ->default('root')
                            ->helperText('Default: root'),
                        Forms\Components\TextInput::make('mysql_credentials.password')
                            ->password()
                            ->dehydrated(true)
                            ->default(env('MYSQL_ROOT_PASSWORD', 'change_me_in_production'))
                            ->helperText('Default dari config env'),
                    ])->columns(5),

                Forms\Components\Section::make('Active SaaS Features')
                    ->schema([
                        Forms\Components\Select::make('active_features')
                            ->multiple()
                            ->options([
                                'vision_ai' => 'Vision AI (Inventory Scan)',
                                'nemotron_ai' => 'Nemotron AI (Menu Suggestion)',
                                'routing_optimization' => 'Fleet Routing Optimization',
                             ])
                            ->required(),
                    ]),

                Forms\Components\Section::make('Branding Configuration')
                    ->description('Theme values injected into the tenant\'s Vue dashboard')
                    ->schema([
                        Forms\Components\TextInput::make('branding_config.title')
                            ->required()
                            ->default('Nutri-Safe Delivery'),
                        Forms\Components\TextInput::make('branding_config.primary_color')
                            ->helperText('RGB format: e.g. 99, 102, 241')
                            ->required()
                            ->default('99, 102, 241'),
                        Forms\Components\TextInput::make('branding_config.secondary_color')
                            ->helperText('RGB format: e.g. 236, 72, 153')
                            ->required()
                            ->default('236, 72, 153'),
                        Forms\Components\TextInput::make('branding_config.glow_color')
                            ->helperText('RGB format: e.g. 147, 51, 234')
                            ->required()
                            ->default('147, 51, 234'),
                        Forms\Components\TextInput::make('branding_config.logo_url')
                            ->maxLength(255)
                            ->nullable(),
                    ])->columns(5),
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('name')
                    ->searchable()
                    ->sortable(),
                Tables\Columns\TextColumn::make('domain')
                    ->searchable()
                    ->sortable(),
                Tables\Columns\TextColumn::make('api_key')
                    ->searchable()
                    ->toggleable(isToggledHiddenByDefault: true),
                // FIX #6: Tampilkan status aktif di tabel
                Tables\Columns\IconColumn::make('is_active')
                    ->label('Status')
                    ->boolean()
                    ->trueIcon('heroicon-o-check-circle')
                    ->falseIcon('heroicon-o-x-circle')
                    ->trueColor('success')
                    ->falseColor('danger'),
                Tables\Columns\TextColumn::make('active_features')
                    ->badge()
                    ->separator(',')
                    ->color('info'),
                Tables\Columns\TextColumn::make('branding_config.title')
                    ->label('Dashboard Title')
                    ->sortable(),
                Tables\Columns\TextColumn::make('created_at')
                    ->dateTime()
                    ->sortable()
                    ->toggleable(isToggledHiddenByDefault: true),
            ])
            ->filters([
                //
            ])
            ->actions([
                Tables\Actions\EditAction::make(),
            ])
            ->bulkActions([
                Tables\Actions\BulkActionGroup::make([
                    Tables\Actions\DeleteBulkAction::make(),
                ]),
            ]);
    }

    public static function getRelations(): array
    {
        return [
            //
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListTenants::route('/'),
            'create' => Pages\CreateTenant::route('/create'),
            'edit' => Pages\EditTenant::route('/{record}/edit'),
        ];
    }
}
