import { defineStore } from 'pinia'
import axios from 'axios'

export const useTenantStore = defineStore('tenant', {
  state: () => ({
    apiKey: localStorage.getItem('tenant_api_key') || 'nutri_key_001_restaurant',
    // DYNAMIC IP: ambil hostname dari browser secara otomatis
    // Kalau buka di localhost → localhost:8080
    // Kalau buka dari HP/device lain di LAN → pakai IP komputer yang sama otomatis
    apiUrl: (() => {
      const stored = localStorage.getItem('tenant_api_url')
      if (stored && typeof window !== 'undefined') {
        try {
          const storedUrl = new URL(stored)
          if (storedUrl.hostname === window.location.hostname) {
            return stored
          }
          if ((storedUrl.hostname === 'localhost' || storedUrl.hostname === '127.0.0.1' || storedUrl.hostname === 'laravel-admin') && 
              (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
            return `http://${window.location.hostname}:8080`
          }
        } catch (e) {}
      }
      return typeof window !== 'undefined'
        ? `http://${window.location.hostname}:8080`
        : (import.meta.env.VITE_API_URL || 'http://localhost:8080')
    })(),
    laravelUrl: localStorage.getItem('tenant_laravel_url') || (
      typeof window !== 'undefined'
        ? `http://${window.location.hostname}:8002`
        : 'http://localhost:8002'
    ),
    tenantId: null,
    tenantName: '',
    activeFeatures: [],
    brandingConfig: {
      title: 'Nutri-Safe Delivery',
      primary_color: '0, 119, 182',
      secondary_color: '0, 180, 216',
      glow_color: '144, 224, 239',
      logo_url: ''
    },
    isAuthenticated: false,
    loading: false,
    error: null,
    // FIX #3: Tambahkan role agar persistent & bisa dipakai router guard
    role: localStorage.getItem('tenant_role') || 'admin', // 'admin' | 'kitchen' | 'courier'
    userId: localStorage.getItem('tenant_user_id') || null,
    userEmail: localStorage.getItem('tenant_user_email') || '',
    userName: localStorage.getItem('tenant_user_name') || '',
  }),
  actions: {
    setApiKey(key) {
      this.apiKey = key
      localStorage.setItem('tenant_api_key', key)
    },

    // Izinkan user override apiUrl manual (misal dari settings)
    setApiUrl(url) {
      this.apiUrl = url
      localStorage.setItem('tenant_api_url', url)
    },

    // FIX #3: Action baru untuk set + persist role pilihan user
    setRole(role) {
      this.role = role
      localStorage.setItem('tenant_role', role)
    },

    setUser(user) {
      if (user) {
        this.userId = user.id
        this.userEmail = user.email
        this.userName = user.name
        localStorage.setItem('tenant_user_id', user.id)
        localStorage.setItem('tenant_user_email', user.email)
        localStorage.setItem('tenant_user_name', user.name)
      } else {
        this.userId = null
        this.userEmail = ''
        this.userName = ''
        localStorage.removeItem('tenant_user_id')
        localStorage.removeItem('tenant_user_email')
        localStorage.removeItem('tenant_user_name')
      }
    },

    async detectLaravelUrl() {
      if (typeof window === 'undefined') return
      const hostname = window.location.hostname
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 600)
        await fetch(`http://${hostname}:8002/admin/login`, {
          method: 'HEAD',
          mode: 'no-cors',
          signal: controller.signal
        })
        clearTimeout(timeoutId)
        this.laravelUrl = `http://${hostname}:8002`
        localStorage.setItem('tenant_laravel_url', this.laravelUrl)
        return
      } catch (e) {
        // failed or connection refused
      }
      this.laravelUrl = `http://${hostname}:8000`
      localStorage.setItem('tenant_laravel_url', this.laravelUrl)
    },

    async fetchTenantConfig() {
      await this.detectLaravelUrl()
      if (!this.apiKey) {
        this.error = 'API Key is required'
        return false
      }
      this.loading = true
      this.error = null
      try {
        const response = await axios.get(`${this.apiUrl}/api/tenant/config`, {
          headers: {
            'X-API-Key': this.apiKey
          }
        })
        const data = response.data
        this.tenantId = data.tenant_id
        this.tenantName = data.tenant_name
        this.activeFeatures = data.active_features || []

        if (data.branding_config) {
          const brand = typeof data.branding_config === 'string'
            ? JSON.parse(data.branding_config)
            : data.branding_config

          this.brandingConfig = {
            title: brand.title || 'Nutri-Safe Delivery',
            primary_color: brand.primary_color || '99, 102, 241',
            secondary_color: brand.secondary_color || '236, 72, 153',
            glow_color: brand.glow_color || '147, 51, 234',
            logo_url: brand.logo_url || ''
          }
        }

        this.isAuthenticated = true
        this.applyBranding()
        return true
      } catch (err) {
        this.error = err.response?.data?.error || 'Authentication failed. Please check your API Key.'
        this.isAuthenticated = false
        return false
      } finally {
        this.loading = false
      }
    },

    applyBranding() {
      document.title = this.brandingConfig.title
      const root = document.documentElement
      root.style.setProperty('--theme-primary', this.brandingConfig.primary_color)
      root.style.setProperty('--theme-secondary', this.brandingConfig.secondary_color)
      root.style.setProperty('--theme-glow', this.brandingConfig.glow_color)
    },

    logout() {
      this.apiKey = ''
      this.isAuthenticated = false
      this.tenantId = null
      this.tenantName = ''
      this.activeFeatures = []
      this.role = 'admin'
      this.userId = null
      this.userEmail = ''
      this.userName = ''
      localStorage.removeItem('tenant_api_key')
      localStorage.removeItem('tenant_role') // FIX #3: bersihkan role saat logout
      localStorage.removeItem('tenant_user_id')
      localStorage.removeItem('tenant_user_email')
      localStorage.removeItem('tenant_user_name')
      // Jangan hapus tenant_api_url — biar tidak perlu re-enter server address
    }
  }
})
