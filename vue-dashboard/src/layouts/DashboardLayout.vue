<template>
  <div class="relative min-h-screen bg-[#FAFAF5] text-gray-900 overflow-x-hidden font-sans flex flex-col lg:flex-row">
    <!-- Mesh Background -->
    <div class="mesh-bg"></div>

    <!-- Dynamic branded ambient orbs -->
    <div
      class="absolute top-0 right-1/4 w-[600px] h-[600px] rounded-full blur-[140px] opacity-15 pointer-events-none transition-all duration-1000"
      :style="{ background: `radial-gradient(circle, rgba(${tenantStore.brandingConfig.primary_color},1), transparent)` }"
    ></div>
    <div
      class="absolute bottom-0 left-1/4 w-[500px] h-[500px] rounded-full blur-[140px] opacity-10 pointer-events-none transition-all duration-1000"
      :style="{ background: `radial-gradient(circle, rgba(${tenantStore.brandingConfig.secondary_color},1), transparent)` }"
    ></div>

    <!-- Mobile Header -->
    <header class="lg:hidden h-14 border-b border-gray-200 bg-white flex items-center justify-between px-4 shrink-0 z-30 relative">
      <div class="flex items-center gap-3">
        <button
          @click="isSidebarOpen = !isSidebarOpen"
          class="p-1.5 text-gray-500 hover:text-gray-900 transition-colors cursor-pointer rounded-lg hover:bg-gray-100"
        >
          <MenuIcon class="w-5 h-5" />
        </button>
        <div class="flex items-center gap-2">
          <div class="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-white text-xs shadow-lg"
               style="background: linear-gradient(135deg, rgb(var(--theme-primary)), rgb(var(--theme-secondary)))">
            N
          </div>
          <span class="text-sm font-bold text-gray-900 truncate max-w-[120px]">
            {{ tenantStore.brandingConfig.title || 'NutriSafe' }}
          </span>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <span class="badge badge-live">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block"></span>
          Live
        </span>
      </div>
    </header>

    <!-- Sidebar Backdrop -->
    <div
      v-if="isSidebarOpen"
      @click="isSidebarOpen = false"
      class="fixed inset-0 bg-black/30 backdrop-blur-sm z-30 lg:hidden"
    ></div>

    <!-- Sidebar -->
    <aside
      class="fixed inset-y-0 left-0 w-64 lg:static lg:w-64 flex flex-col justify-between shrink-0 z-40 transition-transform duration-300 transform lg:transform-none"
      :class="isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'"
      style="background: #FFFFFF; border-right: 1px solid #E2E8F0; box-shadow: 2px 0 8px rgba(0,0,0,0.04);"
    >
      <div>
        <!-- Brand Header -->
        <div class="p-5 flex items-center justify-between" style="border-bottom: 1px solid #E2E8F0;">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center font-black text-white shadow-lg animate-glow-pulse"
                 style="background: linear-gradient(135deg, rgb(var(--theme-primary)), rgb(var(--theme-secondary)))">
              N
            </div>
            <div>
              <h2 class="text-sm font-bold text-gray-900 leading-tight">
                {{ tenantStore.brandingConfig.title || 'NutriSafe' }}
              </h2>
              <p class="text-[10px] text-gray-400 font-mono uppercase tracking-widest mt-0.5">
                {{ tenantStore.tenantName || 'Tenant Portal' }}
              </p>
            </div>
          </div>
          <button
            @click="isSidebarOpen = false"
            class="lg:hidden p-1.5 text-gray-400 hover:text-gray-900 cursor-pointer rounded-lg hover:bg-gray-100"
          >
            <XIcon class="w-4 h-4" />
          </button>
        </div>

        <!-- Navigation -->
        <nav class="p-3 space-y-1 mt-2">
          <router-link
            to="/dispatch"
            @click="isSidebarOpen = false"
            class="nav-link"
            :class="{ 'active': isActiveRoute('/dispatch') }"
          >
            <div class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                 :class="isActiveRoute('/dispatch') ? 'bg-blue-50' : 'bg-gray-50'">
              <TruckIcon class="w-4 h-4" :class="isActiveRoute('/dispatch') ? 'text-blue-600' : 'text-gray-400'" />
            </div>
            <div>
              <div class="text-sm font-semibold">Delivery Dispatch</div>
              <div class="text-[10px] text-gray-400 mt-0.5">Fleet routing & AI optimization</div>
            </div>
          </router-link>

          <router-link
            to="/inventory"
            @click="isSidebarOpen = false"
            class="nav-link"
            :class="{ 'active': isActiveRoute('/inventory') }"
          >
            <div class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                 :class="isActiveRoute('/inventory') ? 'bg-emerald-50' : 'bg-gray-50'">
              <FileSpreadsheetIcon class="w-4 h-4" :class="isActiveRoute('/inventory') ? 'text-emerald-600' : 'text-gray-400'" />
            </div>
            <div>
              <div class="text-sm font-semibold">Inventory & Meal AI</div>
              <div class="text-[10px] text-gray-400 mt-0.5">Vision scan & Nemotron suggest</div>
            </div>
          </router-link>

          <router-link
            to="/courier"
            @click="isSidebarOpen = false"
            class="nav-link"
            :class="{ 'active': isActiveRoute('/courier') }"
          >
            <div class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                 :class="isActiveRoute('/courier') ? 'bg-rose-50' : 'bg-gray-50'">
              <MapPinIcon class="w-4 h-4" :class="isActiveRoute('/courier') ? 'text-rose-600' : 'text-gray-400'" />
            </div>
            <div>
              <div class="text-sm font-semibold">Courier Portal</div>
              <div class="text-[10px] text-gray-400 mt-0.5">Live GPS navigator (mobile)</div>
            </div>
          </router-link>
        </nav>
      </div>

      <!-- Footer -->
      <div class="p-3 space-y-3" style="border-top: 1px solid #E2E8F0;">
        <!-- Active Features Chips -->
        <div class="px-2 py-3 rounded-xl" style="background: #F8FAFC; border: 1px solid #E2E8F0;">
          <p class="text-[9px] text-gray-400 uppercase tracking-widest font-bold mb-2 px-1">Active Features</p>
          <div class="flex flex-wrap gap-1">
            <span
              v-for="feat in tenantStore.activeFeatures"
              :key="feat"
              class="text-[9px] px-2 py-0.5 rounded-full font-mono font-semibold"
              style="background: #F0F9FF; border: 1px solid #BAE6FD; color: #0077B6;"
            >
              {{ feat }}
            </span>
          </div>
        </div>

        <!-- Logout -->
        <button
          @click="handleLogout"
          class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer text-sm transition-all duration-200 text-gray-500 hover:text-rose-600 group"
          style="border: 1px solid transparent;"
          :style="{ ':hover': { background: 'rgba(244,63,94,0.08)', borderColor: 'rgba(244,63,94,0.15)' } }"
          onmouseenter="this.style.background='rgba(244,63,94,0.08)'; this.style.borderColor='rgba(244,63,94,0.15)'"
          onmouseleave="this.style.background='transparent'; this.style.borderColor='transparent'"
        >
          <LogOutIcon class="w-4 h-4" />
          <span class="font-medium">Sign Out</span>
        </button>
      </div>
    </aside>

    <!-- Main Content -->
    <main class="flex-1 flex flex-col min-w-0 z-10 overflow-y-auto relative">
      <!-- Top Header Bar -->
      <header class="hidden lg:flex h-14 items-center justify-between px-8 shrink-0"
              style="border-bottom: 1px solid #E2E8F0; background: #FFFFFF;">
        <div class="flex items-center gap-3">
          <h1 class="text-base font-bold text-gray-900">{{ pageTitle }}</h1>
        </div>
        <div class="flex items-center gap-3">
          <span class="badge badge-live">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block"></span>
            Tenant API Active
          </span>
          <div class="w-px h-4" style="background: #E2E8F0;"></div>
          <span class="text-xs text-gray-400 font-mono">{{ tenantStore.tenantName }}</span>
        </div>
      </header>

      <!-- Page Content -->
      <div class="flex-1 p-4 lg:p-6">
        <router-view />
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTenantStore } from '@/stores/tenant'
import {
  Truck as TruckIcon,
  FileSpreadsheet as FileSpreadsheetIcon,
  LogOut as LogOutIcon,
  MapPin as MapPinIcon,
  Menu as MenuIcon,
  X as XIcon,
} from 'lucide-vue-next'

const tenantStore = useTenantStore()
const route = useRoute()
const router = useRouter()
const isSidebarOpen = ref(false)

const isActiveRoute = (path) => route.path === path

const pageTitle = computed(() => {
  if (route.path === '/dispatch') return 'Delivery Fleet Dispatcher'
  if (route.path === '/inventory') return 'Inventory Vision & Menu AI'
  if (route.path === '/courier') return 'Courier Portal'
  return 'Dashboard'
})

const handleLogout = () => {
  tenantStore.logout()
  router.push({ name: 'Login' })
}
</script>
