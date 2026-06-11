<x-filament-panels::page>
    <div class="space-y-6">
        {{-- Welcome Banner --}}
        <div class="rounded-2xl p-6" style="background: linear-gradient(135deg, #0077B6, #00B4D8); color: white;">
            <div class="flex items-center justify-between">
                <div>
                    <h2 class="text-2xl font-bold">Welcome to NutriSafe</h2>
                    <p class="mt-1 text-blue-100">MBG Smart Logistics Platform — SuperAdmin Control Panel</p>
                    <p class="mt-2 text-sm text-blue-200">
                        Manage tenants, configure AI features, and monitor delivery operations.
                    </p>
                </div>
                <div class="hidden lg:block">
                    <x-heroicon-o-truck class="w-20 h-20 text-white/20" />
                </div>
            </div>
        </div>

        {{-- Stats Widgets --}}
        @livewire(\App\Filament\Widgets\StatsOverview::class)

        {{-- Quick Actions --}}
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <a href="/admin/tenants" class="group rounded-xl p-5 transition-all hover:shadow-md" style="background: #FFFFFF; border: 1px solid #E2E8F0;">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 rounded-xl flex items-center justify-center" style="background: #F0F9FF;">
                        <x-heroicon-o-building-office-2 class="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                        <h3 class="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">Manage Tenants</h3>
                        <p class="text-sm text-gray-500">Add, edit, or deactivate SaaS tenants</p>
                    </div>
                </div>
            </a>

            <a href="/admin/users" class="group rounded-xl p-5 transition-all hover:shadow-md" style="background: #FFFFFF; border: 1px solid #E2E8F0;">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 rounded-xl flex items-center justify-center" style="background: #F0FDF4;">
                        <x-heroicon-o-users class="w-6 h-6 text-emerald-600" />
                    </div>
                    <div>
                        <h3 class="font-semibold text-gray-900 group-hover:text-emerald-600 transition-colors">Manage Users</h3>
                        <p class="text-sm text-gray-500">Create accounts for tenant staff</p>
                    </div>
                </div>
            </a>

            <div class="rounded-xl p-5" style="background: #FFFFFF; border: 1px solid #E2E8F0;">
                <div class="flex items-center gap-4">
                    <div class="w-12 h-12 rounded-xl flex items-center justify-center" style="background: #FFFBEB;">
                        <x-heroicon-o-cpu-chip class="w-6 h-6 text-amber-600" />
                    </div>
                    <div>
                        <h3 class="font-semibold text-gray-900">AI Status</h3>
                        <p class="text-sm text-gray-500">A2C Routing, Vision AI, Nemotron</p>
                    </div>
                </div>
                <div class="mt-3 flex gap-2">
                    <span class="px-2 py-0.5 text-xs font-semibold rounded-full" style="background: #F0FDF4; color: #16A34A;">A2C Active</span>
                    <span class="px-2 py-0.5 text-xs font-semibold rounded-full" style="background: #F0FDF4; color: #16A34A;">Vision OK</span>
                    <span class="px-2 py-0.5 text-xs font-semibold rounded-full" style="background: #F0FDF4; color: #16A34A;">Nimotron OK</span>
                </div>
            </div>
        </div>

        {{-- System Info --}}
        <div class="rounded-xl p-5" style="background: #FFFFFF; border: 1px solid #E2E8F0;">
            <h3 class="font-semibold text-gray-900 mb-3">System Architecture</h3>
            <div class="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div class="text-center p-3 rounded-lg" style="background: #F8FAFC;">
                    <div class="text-xs font-mono text-gray-400">Backend</div>
                    <div class="text-sm font-bold text-gray-900">Laravel 11</div>
                </div>
                <div class="text-center p-3 rounded-lg" style="background: #F8FAFC;">
                    <div class="text-xs font-mono text-gray-400">API Gateway</div>
                    <div class="text-sm font-bold text-gray-900">Golang Gin</div>
                </div>
                <div class="text-center p-3 rounded-lg" style="background: #F8FAFC;">
                    <div class="text-xs font-mono text-gray-400">AI Engine</div>
                    <div class="text-sm font-bold text-gray-900">PyTorch CUDA</div>
                </div>
                <div class="text-center p-3 rounded-lg" style="background: #F8FAFC;">
                    <div class="text-xs font-mono text-gray-400">Frontend</div>
                    <div class="text-sm font-bold text-gray-900">Vue 3 + Expo</div>
                </div>
                <div class="text-center p-3 rounded-lg" style="background: #F8FAFC;">
                    <div class="text-xs font-mono text-gray-400">Database</div>
                    <div class="text-sm font-bold text-gray-900">SQLite + MySQL</div>
                </div>
            </div>
        </div>
    </div>
</x-filament-panels::page>
