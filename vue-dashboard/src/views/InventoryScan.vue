<template>
  <div class="space-y-6">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">

      <!-- Upload Card -->
      <div
        class="glass-card p-6 flex flex-col card-3d-wrapper"
        @mousemove="tilt1.onMouseMove"
        @mouseleave="tilt1.onMouseLeave"
      >
        <div class="card-3d h-full flex flex-col" :style="tilt1.style.value">
          <!-- Header -->
          <div class="mb-5 card-3d-content">
            <div class="flex items-center gap-3 mb-1">
              <div class="w-8 h-8 rounded-lg flex items-center justify-center"
                   style="background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.25);">
                <ScanIcon class="w-4 h-4 text-indigo-500" />
              </div>
              <h2 class="text-base font-bold text-slate-800">Vision AI — Inventory Scan</h2>
            </div>
            <p class="text-xs text-slate-500 ml-11">Upload kitchen receipt to register stock via Llama Vision</p>
          </div>

          <!-- Drop Zone -->
          <div
            class="relative flex-1 min-h-[220px] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer overflow-hidden group transition-all duration-300 card-3d-content"
            style="border: 1px solid #E2E8F0;"
          >
            <input
              ref="fileInput"
              type="file"
              class="hidden"
              accept="image/png,image/jpeg,image/jpg"
              @change="handleFileUpload"
            />

            <!-- Preview -->
            <div v-if="imagePreview" class="absolute inset-0">
              <img :src="imagePreview" class="w-full h-full object-cover opacity-70" />
              <div class="absolute inset-0 flex items-center justify-center"
                   style="background: rgba(3,7,18,0.5); backdrop-filter: blur(4px);">
                <div class="text-center">
                  <div class="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold text-white"
                       style="background: rgba(99,102,241,0.2); border: 1px solid rgba(99,102,241,0.3);">
                    <CheckCircleIcon class="w-4 h-4 text-indigo-400" />
                    Image Ready — Click to Change
                  </div>
                </div>
              </div>
            </div>

            <!-- Empty State -->
            <div v-else class="text-center space-y-3 transition-transform duration-300 group-hover:scale-105">
              <div class="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center transition-all duration-300 group-hover:scale-110"
                   :class="isDragging ? 'bg-indigo-500/20 glow-primary' : 'bg-slate-50'"
                   style="border: 1px solid #E2E8F0;">
              </div>
              <div>
                <p class="text-sm font-semibold text-slate-700">
                  {{ isDragging ? 'Drop it here!' : 'Drop image or click to upload' }}
                </p>
                <p class="text-[10px] text-slate-500 font-mono mt-1">PNG · JPG · JPEG</p>
              </div>
            </div>

            <!-- Scan line animation when scanning -->
            <div v-if="scanning" class="absolute inset-0 pointer-events-none overflow-hidden rounded-2xl">
              <div class="w-full h-0.5 bg-gradient-to-r from-transparent via-indigo-400 to-transparent"
                   style="animation: scan-line 2s linear infinite;"></div>
            </div>
          </div>

          <!-- Status Info -->
          <div v-if="scanningInfo" class="mt-3 card-3d-content">
            <div class="flex items-center gap-2 p-3 rounded-xl text-[11px] font-mono"
                 style="background: rgba(99,102,241,0.07); border: 1px solid rgba(99,102,241,0.15);">
              <div class="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse shrink-0"></div>
              <span class="text-indigo-300">{{ scanningInfo }}</span>
            </div>
          </div>

          <!-- Scan Button -->
          <button
            @click="scanReceipt"
            :disabled="!selectedFile || scanning"
            class="btn-primary mt-4 py-3 text-sm w-full disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none card-3d-content"
          >
            <span v-if="scanning" class="flex items-center justify-center gap-2">
              <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
              </svg>
              Scanning with Llama Vision...
            </span>
            <span v-else class="flex items-center justify-center gap-2">
              <ScanIcon class="w-4 h-4" />
              Trigger Inventory Scan
            </span>
          </button>
        </div>
      </div>

      <!-- Results Card -->
      <div
        class="glass-card p-6 flex flex-col card-3d-wrapper"
        @mousemove="tilt2.onMouseMove"
        @mouseleave="tilt2.onMouseLeave"
      >
        <div class="card-3d h-full flex flex-col" :style="tilt2.style.value">
          <!-- Header -->
          <div class="flex items-center justify-between mb-5 card-3d-content">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-lg flex items-center justify-center"
                   style="background: rgba(16,185,129,0.15); border: 1px solid rgba(16,185,129,0.25);">
                <ClipboardListIcon class="w-4 h-4 text-emerald-500" />
              </div>
              <div>
                <h2 class="text-base font-bold text-slate-800">Scanned Ingredient Registry</h2>
                <p class="text-[10px] text-slate-500 mt-0.5">Items parsed & logged to tenant DB</p>
              </div>
            </div>
            <div v-if="scannedIngredients.length">
              <span class="badge" style="background: rgba(245,158,11,0.12); border-color: rgba(245,158,11,0.3); color: rgb(251,191,36);">
                ⏱ {{ urgencyMin }}m urgency
              </span>
            </div>
          </div>

          <!-- Empty State -->
          <div
            v-if="!scannedIngredients.length"
            class="flex-1 flex flex-col items-center justify-center p-8 text-center rounded-2xl card-3d-content"
            style="border: 1px dashed #E2E8F0;"
          >
            <div class="w-12 h-12 rounded-2xl flex items-center justify-center mb-3"
                 style="background: #F8FAFC; border: 1px solid #E2E8F0;">
              <ClipboardListIcon class="w-6 h-6 text-slate-500" />
            </div>
            <p class="text-xs font-semibold text-slate-500">No inventory scanned yet</p>
            <p class="text-[10px] text-slate-500 mt-1">Upload a receipt image to initialize scan</p>
          </div>

          <!-- Ingredient List -->
          <div v-else class="flex-1 space-y-2 overflow-y-auto max-h-64 pr-1 card-3d-content">
            <transition-group name="slide-up" tag="div" class="space-y-2">
              <div
                v-for="(item, index) in scannedIngredients"
                :key="index"
                class="flex items-center justify-between p-3 rounded-xl transition-all duration-200 hover:bg-slate-100/50 group"
                style="background: #F8FAFC; border: 1px solid #E2E8F0;"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-2 h-2 rounded-full shrink-0"
                       :class="{
                         'bg-rose-400': (item.risk_level || 'low').toLowerCase() === 'high',
                         'bg-amber-400': ['med','medium'].includes((item.risk_level || 'low').toLowerCase()),
                         'bg-emerald-400': (item.risk_level || 'low').toLowerCase() === 'low'
                       }"></div>
                  <div class="min-w-0">
                    <h4 class="text-xs font-bold text-slate-800 truncate">{{ item.name }}</h4>
                    <p class="text-[10px] text-slate-500 font-mono">{{ item.quantity || 'N/A' }}</p>
                  </div>
                </div>
                <span class="badge shrink-0 ml-2"
                      :class="{
                        'badge-risk-high': (item.risk_level || 'low').toLowerCase() === 'high',
                        'badge-risk-med': ['med','medium'].includes((item.risk_level || 'low').toLowerCase()),
                        'badge-risk-low': (item.risk_level || 'low').toLowerCase() === 'low'
                      }">
                  {{ item.risk_level || 'low' }}
                </span>
              </div>
            </transition-group>
          </div>

          <!-- Nemotron Button -->
          <div class="mt-4 pt-4 card-3d-content" style="border-top: 1px solid #E2E8F0;">
            <button
              @click="getMenuRecommendation"
              :disabled="!scannedIngredients.length || suggesting"
              class="btn-glass w-full py-3 text-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span v-if="suggesting" class="flex items-center justify-center gap-2">
                <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                </svg>
                Nemotron-70B Planning...
              </span>
              <span v-else class="flex items-center justify-center gap-2">
                <BrainIcon class="w-4 h-4 text-slate-400" />
                Ask Nemotron AI for Meal Plan
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- AI Meal Suggestion Output -->
    <transition name="fade-slide">
      <div
        v-if="recommendedMenu || suggesting"
        class="glass-card p-6 relative overflow-hidden card-3d-wrapper"
        @mousemove="tilt3.onMouseMove"
        @mouseleave="tilt3.onMouseLeave"
      >
        <div class="card-3d" :style="tilt3.style.value">
          <!-- Top gradient shimmer -->
          <div class="absolute top-0 inset-x-0 h-px"
               style="background: linear-gradient(to right, transparent, rgba(99,102,241,0.6), rgba(236,72,153,0.4), transparent);"></div>

          <!-- Subtle background pattern -->
          <div class="absolute inset-0 opacity-30 pointer-events-none"
               style="background: radial-gradient(ellipse 60% 40% at 30% 50%, rgba(99,102,241,0.08), transparent);"></div>

          <div class="relative card-3d-content">
            <div class="flex items-center gap-3 mb-5">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center animate-glow-pulse"
                   style="background: linear-gradient(135deg, rgb(99,102,241), rgb(236,72,153));">
                <BrainIcon class="w-5 h-5 text-white" />
              </div>
              <div>
                <p class="text-[9px] font-mono uppercase tracking-widest text-indigo-500 font-bold">Nemotron-70B Output</p>
                <h2 class="text-lg font-bold text-slate-800 leading-tight">AI Meal Recommendation</h2>
              </div>
            </div>

            <!-- Loading skeleton -->
            <div v-if="suggesting" class="space-y-3 animate-pulse">
              <div class="h-5 rounded-lg w-1/3" style="background: #E2E8F0;"></div>
              <div class="h-3 rounded w-3/4" style="background: #F1F5F9;"></div>
              <div class="h-3 rounded w-2/3" style="background: #F1F5F9;"></div>
              <div class="h-3 rounded w-4/5" style="background: #F1F5F9;"></div>
            </div>

            <div v-else class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <!-- Suggested Dish -->
              <div class="p-4 rounded-2xl flex flex-col justify-between"
                   style="background: rgba(99,102,241,0.08); border: 1px solid rgba(99,102,241,0.2);">
                <div>
                  <p class="text-[9px] font-mono text-indigo-500 uppercase tracking-widest font-bold mb-2">Suggested Recipe</p>
                  <h3 class="text-lg font-black text-slate-800 leading-snug">
                    {{ recommendedMenu.suggested_menu }}
                  </h3>
                </div>
                <div class="mt-4 pt-3" style="border-top: 1px solid rgba(99,102,241,0.2);">
                  <p class="text-[10px] text-slate-500 font-mono">
                    Generated {{ formatDate(recommendedMenu.generated_at) }}
                  </p>
                </div>
              </div>
 
              <!-- Reasoning -->
              <div class="md:col-span-2 p-4 rounded-2xl"
                   style="background: #F8FAFC; border: 1px solid #E2E8F0;">
                <p class="text-[9px] font-mono text-pink-500 uppercase tracking-widest font-bold mb-2">Nutritional & Logistics Logic</p>
                <p class="text-sm text-slate-700 leading-relaxed">
                  {{ recommendedMenu.reasoning }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import axios from 'axios'
import {
  Upload as UploadIcon,
  Scan as ScanIcon,
  ClipboardList as ClipboardListIcon,
  Brain as BrainIcon,
  CheckCircle as CheckCircleIcon,
} from 'lucide-vue-next'
import { useTenantStore } from '@/stores/tenant'

const tenantStore = useTenantStore()

const fileInput = ref(null)
const selectedFile = ref(null)
const imagePreview = ref(null)
const scanning = ref(false)
const scanningInfo = ref('')
const isDragging = ref(false)
const scannedIngredients = ref([])
const urgencyMin = ref(0)
const suggesting = ref(false)
const recommendedMenu = ref(null)

// --- 3D Tilt helper (used per-card) ---
function use3DTilt() {
  const rotX = ref(0)
  const rotY = ref(0)
  const hovered = ref(false)

  const style = computed(() => ({
    transform: hovered.value
      ? `perspective(800px) rotateX(${rotX.value}deg) rotateY(${rotY.value}deg)`
      : 'perspective(800px) rotateX(0deg) rotateY(0deg)',
    transition: hovered.value ? 'transform 0.1s ease-out' : 'transform 0.5s cubic-bezier(0.23,1,0.32,1)',
  }))

  const onMouseMove = (e) => {
    const el = e.currentTarget
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    rotY.value = ((e.clientX - cx) / (rect.width / 2)) * 6
    rotX.value = -((e.clientY - cy) / (rect.height / 2)) * 6
    hovered.value = true
  }

  const onMouseLeave = () => {
    rotX.value = 0; rotY.value = 0; hovered.value = false
  }

  return { style, onMouseMove, onMouseLeave }
}

const tilt1 = use3DTilt()
const tilt2 = use3DTilt()
const tilt3 = use3DTilt()

const triggerFileInput = () => fileInput.value?.click()

const handleFileUpload = (e) => {
  const file = e.target.files[0]
  if (!file) return
  selectedFile.value = file
  const reader = new FileReader()
  reader.onload = (ev) => { imagePreview.value = ev.target.result }
  reader.readAsDataURL(file)
  recommendedMenu.value = null
}

const handleDrop = (e) => {
  isDragging.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file && file.type.startsWith('image/')) {
    selectedFile.value = file
    const reader = new FileReader()
    reader.onload = (ev) => { imagePreview.value = ev.target.result }
    reader.readAsDataURL(file)
    recommendedMenu.value = null
  }
}

const scanReceipt = async () => {
  if (!selectedFile.value) return
  scanning.value = true
  scanningInfo.value = 'Preparing multipart payload...'
  const formData = new FormData()
  formData.append('file', selectedFile.value)
  try {
    scanningInfo.value = 'Uploading to Go Gateway → Llama-3.2-Vision analysis...'
    const res = await axios.post(`${tenantStore.apiUrl}/api/vision/analyze`, formData, {
      headers: { 'Content-Type': 'multipart/form-data', 'X-API-Key': tenantStore.apiKey }
    })
    scannedIngredients.value = res.data.items || []
    urgencyMin.value = res.data.urgency_min || 0
    scanningInfo.value = `✅ ${scannedIngredients.value.length} items extracted and logged to tenant DB.`
  } catch (err) {
    scanningInfo.value = '❌ Scan failed. Check AI service connectivity.'
    console.error(err)
  } finally {
    scanning.value = false
  }
}

const getMenuRecommendation = async () => {
  if (!scannedIngredients.value.length) return
  suggesting.value = true
  recommendedMenu.value = null
  try {
    const res = await axios.post(`${tenantStore.apiUrl}/api/decision/suggest-menu`, {}, {
      headers: { 'X-API-Key': tenantStore.apiKey }
    })
    recommendedMenu.value = res.data
  } catch (err) {
    console.error(err)
  } finally {
    suggesting.value = false
  }
}

const formatDate = (iso) => {
  if (!iso) return ''
  return new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
}
</script>

<style scoped>
.fade-slide-enter-active { transition: all 0.4s cubic-bezier(0.23, 1, 0.32, 1); }
.fade-slide-enter-from { opacity: 0; transform: translateY(16px); }
.slide-up-enter-active { transition: all 0.3s cubic-bezier(0.23, 1, 0.32, 1); }
.slide-up-enter-from { opacity: 0; transform: translateY(8px); }
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
