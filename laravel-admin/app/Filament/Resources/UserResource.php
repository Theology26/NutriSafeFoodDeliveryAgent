<?php

namespace App\Filament\Resources;

use App\Filament\Resources\UserResource\Pages;
use App\Models\Tenant;
use App\Models\User;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Support\Facades\Hash;

class UserResource extends Resource
{
    protected static ?string $model = User::class;

    protected static ?string $navigationIcon = 'heroicon-o-users';

    protected static ?string $navigationLabel = 'Users (Staff)';

    protected static ?int $navigationSort = 2;

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\Section::make('User Information')
                    ->schema([
                        Forms\Components\TextInput::make('name')
                            ->required()
                            ->maxLength(255),

                        Forms\Components\TextInput::make('email')
                            ->email()
                            ->nullable()
                            ->unique(ignoreRecord: true)
                            ->maxLength(255)
                            ->helperText('Kosongkan untuk meng-generate email otomatis (e.g. nama@perusahaan.com)'),

                        Forms\Components\TextInput::make('password')
                            ->password()
                            ->dehydrateStateUsing(fn ($state) => Hash::make($state))
                            ->dehydrated(fn ($state) => filled($state))
                            ->nullable()
                            ->label('Password (Kosongkan untuk default: [role]123)'),
                    ])->columns(3),

                Forms\Components\Section::make('Role & Tenant')
                    ->description('Tentukan role dan tenant (restoran/catering) milik user ini')
                    ->schema([
                        Forms\Components\Select::make('role')
                            ->required()
                            ->options([
                                'admin'   => '🛡️ Admin — Akses penuh dashboard dispatch',
                                'kitchen' => '🍽️ Dapur (Kitchen) — Scan inventori & menu',
                                'courier' => '🚴 Kurir (Courier) — Navigasi GPS & pengiriman',
                            ])
                            ->helperText('Pilih role menentukan halaman apa yang bisa diakses user ini setelah login'),

                        Forms\Components\Select::make('tenant_id')
                            ->label('Tenant (Restoran / Catering)')
                            ->required()
                            ->relationship('tenant', 'name')
                            ->searchable()
                            ->preload()
                            ->helperText('User hanya bisa login ke tenant yang dipilih ini'),
                    ])->columns(2),
            ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                Tables\Columns\TextColumn::make('name')
                    ->searchable()
                    ->sortable(),

                Tables\Columns\TextColumn::make('email')
                    ->searchable()
                    ->sortable(),

                Tables\Columns\BadgeColumn::make('role')
                    ->colors([
                        'primary' => 'admin',
                        'success' => 'kitchen',
                        'warning' => 'courier',
                    ])
                    ->formatStateUsing(fn ($state) => match($state) {
                        'admin'   => '🛡️ Admin',
                        'kitchen' => '🍽️ Dapur',
                        'courier' => '🚴 Kurir',
                        default   => ucfirst($state),
                    }),

                Tables\Columns\TextColumn::make('tenant.name')
                    ->label('Tenant')
                    ->searchable()
                    ->sortable(),

                Tables\Columns\TextColumn::make('created_at')
                    ->dateTime()
                    ->sortable()
                    ->toggleable(isToggledHiddenByDefault: true),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('role')
                    ->options([
                        'admin'   => 'Admin',
                        'kitchen' => 'Dapur (Kitchen)',
                        'courier' => 'Kurir (Courier)',
                    ]),

                Tables\Filters\SelectFilter::make('tenant_id')
                    ->label('Tenant')
                    ->relationship('tenant', 'name'),
            ])
            ->actions([
                Tables\Actions\EditAction::make(),
                Tables\Actions\DeleteAction::make(),
            ])
            ->bulkActions([
                Tables\Actions\BulkActionGroup::make([
                    Tables\Actions\DeleteBulkAction::make(),
                ]),
            ]);
    }

    public static function getRelations(): array
    {
        return [];
    }

    public static function getPages(): array
    {
        return [
            'index'  => Pages\ListUsers::route('/'),
            'create' => Pages\CreateUser::route('/create'),
            'edit'   => Pages\EditUser::route('/{record}/edit'),
        ];
    }
}
