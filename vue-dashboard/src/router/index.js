import { createRouter, createWebHistory } from 'vue-router'
import { useTenantStore } from '@/stores/tenant'
import DashboardLayout from '@/layouts/DashboardLayout.vue'

// FIX #4: Definisikan route mana saja yang diizinkan per role
const ROLE_ROUTES = {
  admin:   ['DeliveryDispatch', 'InventoryScan', 'CourierPortal'], // admin bisa akses semua
  kitchen: ['InventoryScan'],
  courier: ['CourierPortal'],
}

// Default landing page per role
const ROLE_HOME = {
  admin:   'DeliveryDispatch',
  kitchen: 'InventoryScan',
  courier: 'CourierPortal',
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'Login',
      component: () => import('@/views/Login.vue')
    },
    {
      path: '/',
      component: DashboardLayout,
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          redirect: '/dispatch'
        },
        {
          path: 'dispatch',
          name: 'DeliveryDispatch',
          component: () => import('@/views/DeliveryDispatch.vue')
        },
        {
          path: 'inventory',
          name: 'InventoryScan',
          component: () => import('@/views/InventoryScan.vue')
        },
        {
          path: 'courier',
          name: 'CourierPortal',
          component: () => import('@/views/CourierPortal.vue')
        }
      ]
    }
  ]
})

router.beforeEach(async (to, from, next) => {
  const tenantStore = useTenantStore()

  // Belum login → coba restore session dari localStorage
  if (to.meta.requiresAuth && !tenantStore.isAuthenticated) {
    const initialized = await tenantStore.fetchTenantConfig()
    if (!initialized) {
      return next({ name: 'Login' })
    }
  }

  // Sudah login tapi mau ke halaman login → redirect ke home role
  if (to.name === 'Login' && tenantStore.isAuthenticated) {
    const homePage = ROLE_HOME[tenantStore.role] || 'DeliveryDispatch'
    return next({ name: homePage })
  }

  // FIX #4: Proteksi route berdasarkan role — cegah kitchen akses dispatch, dll
  if (to.meta.requiresAuth && tenantStore.isAuthenticated && to.name) {
    const role = tenantStore.role
    const allowedRoutes = ROLE_ROUTES[role] || ROLE_ROUTES['admin']
    if (!allowedRoutes.includes(to.name)) {
      // Redirect ke halaman default untuk role ini
      const homePage = ROLE_HOME[role] || 'DeliveryDispatch'
      return next({ name: homePage })
    }
  }

  next()
})

export default router
