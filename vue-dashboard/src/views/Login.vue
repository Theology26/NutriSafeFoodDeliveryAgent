<template>
  <!-- Animated mesh background -->
  <div class="mesh-bg"></div>

  <div class="relative min-h-screen flex items-center justify-center overflow-hidden px-4 py-12" style="background: #FAFAF5;">
    <!-- Floating orbs removed to prevent any overlay click issues -->

    <!-- Login Card -->
    <div
      class="card-3d-wrapper relative w-full max-w-md z-10"
      @mousemove="onMouseMove"
      @mouseleave="onMouseLeave"
    >
      <div
        ref="cardEl"
        class="card-3d glass-heavy p-8 shadow-lg border border-gray-200"
        :style="cardStyle"
      >
        <!-- Top glow line -->
        <div class="absolute top-0 left-8 right-8 h-px"
             style="background: linear-gradient(to right, transparent, rgba(0,119,182,0.4), transparent);"></div>

        <!-- Logo -->
        <div class="text-center mb-6 card-3d-content">
          <div class="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3 relative animate-glow-pulse"
               style="background: linear-gradient(135deg, #0077B6, #00B4D8);">
            <svg class="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"/>
            </svg>
            <div class="absolute -inset-1 rounded-2xl border border-indigo-500/30 animate-spin"
                 style="animation-duration: 8s;"></div>
          </div>

          <h1 class="text-2xl font-black tracking-tight">
            <span class="gradient-text">NutriSafe</span>
          </h1>
          <p class="mt-1 text-xs text-gray-500 font-medium">
            MBG Smart Logistics Platform
          </p>
        </div>

        <!-- Form -->
        <form @submit.prevent="onSubmit" class="space-y-5 card-3d-content">
          <!-- Login Method Tab Switcher -->
          <div v-if="false" class="grid grid-cols-2 gap-1.5 p-1 bg-gray-100 rounded-xl border border-gray-200">
            <button
              type="button"
              @click="activeTab = 'creds'"
              class="py-1.5 text-[10px] font-bold rounded-lg border transition-all duration-200"
               :class="activeTab === 'creds'
                ? 'bg-blue-500/20 text-blue-600 border-blue-500/30'
                : 'bg-transparent text-gray-400 border-transparent hover:text-gray-600'"
            >
              Email &amp; Password
            </button>
            <button
              type="button"
              @click="activeTab = 'key'"
              class="py-1.5 text-[10px] font-bold rounded-lg border transition-all duration-200"
               :class="activeTab === 'key'
                ? 'bg-blue-500/20 text-blue-600 border-blue-500/30'
                : 'bg-transparent text-gray-400 border-transparent hover:text-gray-600'"
            >
              API Key
            </button>
          </div>

          <!-- Email/Password Fields -->
          <template v-if="activeTab === 'creds'">
            <div>
              <label class="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1.5">
                Email
              </label>
              <input
                id="login-email"
                v-model="email"
                type="email"
                required
                class="input-glass input-neon w-full"
                placeholder="admin@nutrisafe.com"
                autocomplete="email"
              />
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1.5">
                Password
              </label>
              <div class="relative">
                <input
                  id="login-password"
                  v-model="password"
                  :type="showPass ? 'text' : 'password'"
                  required
                  class="input-glass input-neon w-full pr-10"
                  placeholder="••••••••"
                  autocomplete="current-password"
                />
                <button
                  type="button"
                  @click="showPass = !showPass"
                  class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <svg v-if="showPass" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
                  </svg>
                  <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                  </svg>
                </button>
              </div>
            </div>
          </template>

          <!-- API Key Field -->
          <div v-else>
            <label class="block text-xs font-semibold text-gray-500 uppercase tracking-widest mb-1.5">
              Tenant API Key
            </label>
            <div class="relative">
              <input
                id="api-key"
                v-model="apiKey"
                :type="showKey ? 'text' : 'password'"
                required
                class="input-glass input-neon w-full pr-10"
                placeholder="Enter tenant API key..."
                autocomplete="off"
              />
                <button
                  type="button"
                  @click="showKey = !showKey"
                  class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg v-if="showKey" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
                </svg>
                <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- Error Message -->
          <transition name="fade">
            <div v-if="displayError"
                 class="flex items-start gap-2.5 p-3 rounded-xl text-xs bg-rose-50 border border-rose-200">
              <svg class="w-4 h-4 text-rose-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
              </svg>
              <span class="text-rose-700 font-medium">{{ displayError }}</span>
            </div>
          </transition>

          <!-- Submit Button -->
          <button
            type="submit"
            :disabled="isLoading || (activeTab === 'key' ? !apiKey : (!email || !password))"
            class="btn-primary w-full py-2.5 text-sm disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span v-if="isLoading" class="flex items-center justify-center gap-2">
              <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
              </svg>
              Authenticating...
            </span>
            <span v-else>Enter Dashboard →</span>
          </button>
        </form>

        <!-- Footer -->
        <div class="mt-5 pt-4 border-t border-gray-200 text-center card-3d-content">
          <p class="text-[9px] text-gray-400 font-mono">
            Powered by Go · Laravel · Python A2C · NVIDIA NIM
          </p>
        </div>

        <!-- Bottom glow line -->
        <div class="absolute bottom-0 left-8 right-8 h-px"
             style="background: linear-gradient(to right, transparent, rgba(0,180,216,0.3), transparent);"></div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useTenantStore } from '@/stores/tenant'

const tenantStore = useTenantStore()
const router = useRouter()

// Login States
const apiKey = ref(tenantStore.apiKey || '')
const showKey = ref(false)
const cardEl = ref(null)

// Login method tab: 'creds' (Email/Password) or 'key' (API Key)
const activeTab = ref('creds')

// Email/Password tab state
const email = ref('')
const password = ref('')
const showPass = ref(false)
const credLoading = ref(false)
const credError = ref('')

const isLoading = computed(() => tenantStore.loading || credLoading.value)
const displayError = computed(() => activeTab.value === 'creds' ? credError.value : tenantStore.error)

// Selected Role state: 'admin', 'kitchen', 'courier'
const selectedRole = ref('admin')

// Hover state for premium 2D glow effect
const isHovered = ref(false)

const cardStyle = computed(() => ({
  transform: isHovered.value
    ? 'translateY(-6px) scale(1.015)'
    : 'translateY(0) scale(1)',
  boxShadow: isHovered.value
    ? '0 30px 60px -15px rgba(0, 0, 0, 0.8), 0 0 50px -10px rgba(99, 102, 241, 0.4), inset 0 0 20px rgba(255, 255, 255, 0.05)'
    : '0 20px 45px -15px rgba(0, 0, 0, 0.6), inset 0 0 0px rgba(255, 255, 255, 0)',
  borderColor: isHovered.value
    ? 'rgba(99, 102, 241, 0.3)'
    : 'rgba(255, 255, 255, 0.12)',
  transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
}))

const onMouseMove = () => {
  isHovered.value = true
}

const onMouseLeave = () => {
  isHovered.value = false
}

// Demo accounts data mapper
const demos = [
  {
    name: 'Resto - Admin',
    apiKey: 'nutri_key_001_restaurant',
    role: 'admin',
    class: 'hover:bg-blue-500/20 hover:text-blue-600 hover:border-blue-500/30'
  },
  {
    name: 'Resto - Kitchen',
    apiKey: 'nutri_key_001_restaurant',
    role: 'kitchen',
    class: 'hover:bg-emerald-500/20 hover:text-emerald-600 hover:border-emerald-500/30'
  },
  {
    name: 'Resto - Courier',
    apiKey: 'nutri_key_001_restaurant',
    role: 'courier',
    class: 'hover:bg-rose-500/20 hover:text-rose-600 hover:border-rose-500/30'
  },
  {
    name: 'Catering - Admin',
    apiKey: 'nutri_key_002_catering',
    role: 'admin',
    class: 'hover:bg-blue-500/20 hover:text-blue-600 hover:border-blue-500/30'
  },
  {
    name: 'Catering - Kitchen',
    apiKey: 'nutri_key_002_catering',
    role: 'kitchen',
    class: 'hover:bg-emerald-500/20 hover:text-emerald-600 hover:border-emerald-500/30'
  },
  {
    name: 'Catering - Courier',
    apiKey: 'nutri_key_002_catering',
    role: 'courier',
    class: 'hover:bg-rose-500/20 hover:text-rose-600 hover:border-rose-500/30'
  }
]

const selectDemo = (demo) => {
  apiKey.value = demo.apiKey
  selectedRole.value = demo.role
  activeTab.value = 'key'
}

// Redirect to the appropriate portal based on the selected/returned role
const redirectByRole = (role) => {
  if (role === 'kitchen') {
    router.push({ name: 'InventoryScan' })
  } else if (role === 'courier') {
    router.push({ name: 'CourierPortal' })
  } else {
    router.push({ name: 'DeliveryDispatch' })
  }
}

const handleLogin = async () => {
  tenantStore.setApiKey(apiKey.value)
  const success = await tenantStore.fetchTenantConfig()

  if (success) {
    // FIX #3: simpan role ke store agar persistent
    tenantStore.setRole(selectedRole.value)
    redirectByRole(selectedRole.value)
  }
}

const handleCredLogin = async () => {
  if (!email.value || !password.value) return
  credLoading.value = true
  credError.value = ''
  try {
    const res = await fetch(`${tenantStore.apiUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.value, password: password.value }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Login failed')

    // Jangan override apiUrl — pakai yang sudah di-set otomatis dari hostname
    tenantStore.setApiKey(data.api_key)
    const success = await tenantStore.fetchTenantConfig()
    if (success) {
      // FIX #3: ambil role dari response server, fallback ke pilihan user
      const serverRole = data.user?.role
      if (serverRole === 'admin' || serverRole === 'kitchen' || serverRole === 'courier') {
        selectedRole.value = serverRole
      }
      // Simpan role & user info ke store
      tenantStore.setRole(selectedRole.value)
      tenantStore.setUser(data.user)
      redirectByRole(selectedRole.value)
    } else {
      credError.value = tenantStore.error || 'Credentials valid but API Key verification failed'
    }
  } catch (e) {
    credError.value = e.message || 'Login error'
  } finally {
    credLoading.value = false
  }
}

const onSubmit = () => {
  if (activeTab.value === 'creds') {
    handleCredLogin()
  } else {
    handleLogin()
  }
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.3s, transform 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; transform: translateY(-4px); }
</style>
