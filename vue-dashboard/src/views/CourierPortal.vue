<template>
  <div class="min-h-[calc(100vh-4rem)] flex flex-col bg-slate-50 text-slate-800 font-sans">
    
    <!-- Mobile Status Bar / Controls -->
    <div class="bg-white border-b border-slate-200 p-4 shadow-sm z-20">
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <span class="text-[10px] uppercase font-mono tracking-wider text-rose-500 font-bold bg-rose-50 px-2 py-0.5 rounded-full">
            Courier Active Session
          </span>
          <h2 class="text-lg font-bold text-slate-900 mt-1">Live Navigation & Transit</h2>
        </div>
        
        <div class="flex flex-wrap gap-2 w-full sm:w-auto">
          <!-- Real GPS Toggle -->
          <button 
            @click="toggleRealGPS"
            class="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer"
            :class="useRealGPS 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700' 
              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'"
          >
            <CompassIcon class="w-4 h-4" :class="{'animate-spin': useRealGPS && trackingGPS}" />
            <span>{{ useRealGPS ? 'GPS Tracking Active' : 'Enable Real GPS' }}</span>
          </button>

          <!-- Simulator Trigger -->
          <button 
            v-if="!useRealGPS"
            @click="isNavigating ? stopSimulation() : startSimulation()"
            class="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer"
            :class="isNavigating 
              ? 'bg-rose-50 border-rose-200 text-rose-700' 
              : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'"
            :disabled="!optimizedRoute.length"
          >
            <NavigationIcon class="w-4 h-4" :class="{'animate-pulse': isNavigating}" />
            <span>{{ isNavigating ? 'Stop Simulator' : 'Start GPS Simulator' }}</span>
          </button>

          <button 
            @click="fetchActiveRoute"
            class="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Sync Route
          </button>
        </div>
      </div>

      <!-- Real GPS status or Accuracy indicator -->
      <div v-if="gpsStatus" class="mt-2 text-[10px] font-mono text-slate-500 flex items-center gap-1.5">
        <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-ping"></span>
        <span>{{ gpsStatus }}</span>
      </div>
    </div>

    <!-- Main Navigation Layout -->
    <div class="flex-1 grid grid-cols-1 lg:grid-cols-3 overflow-hidden">
      
      <!-- Interactive Map Area (2 Columns on Large Screens) -->
      <div class="lg:col-span-2 relative h-96 lg:h-auto overflow-hidden bg-slate-100 border-r border-slate-200">
        <!-- Leaflet/MapLibre Map -->
        <div v-show="!mapError" id="map" ref="mapContainer" class="w-full h-full"></div>

        <!-- Map Error Fallback -->
        <div v-if="mapError" class="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-white/95 z-20">
          <AlertCircleIcon class="w-10 h-10 text-rose-500 mb-2" />
          <span class="text-sm font-semibold text-slate-800">Map Loading Error</span>
          <p class="text-xs text-slate-500 mt-1 max-w-[280px]">
            Map tile server is currently unreachable. Drawing schematic vector layout.
          </p>
        </div>

        <!-- Schematic SVG Fallback View -->
        <svg v-if="mapError" class="w-full h-full bg-white" viewBox="0 0 400 400">
          <defs>
            <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(0,0,0,0.03)" stroke-width="1"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />

          <!-- Optimized Path Line -->
          <g v-if="optimizedRoute.length">
            <path 
              :d="optimizedPathString"
              fill="none"
              stroke="#6366f1"
              stroke-width="3.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </g>

          <!-- Depot -->
          <circle 
            :cx="getX(depot.longitude)" 
            :cy="getY(depot.latitude)" 
            r="8" 
            fill="#6366f1"
          />
          <text 
            :x="getX(depot.longitude)" 
            :y="getY(depot.latitude) - 12" 
            text-anchor="middle" 
            fill="#4f46e5" 
            font-size="9" 
            font-weight="bold"
          >
            DEPOT
          </text>

          <!-- School Points -->
          <g v-for="(s, idx) in schools" :key="'svg-school-'+idx">
            <circle 
              :cx="getX(s.longitude)" 
              :cy="getY(s.latitude)" 
              r="6" 
              :fill="getMarkerColor(s)"
            />
            <text 
              :x="getX(s.longitude)" 
              :y="getY(s.latitude) - 10" 
              text-anchor="middle" 
              fill="#475569" 
              font-size="9"
            >
              {{ s.name }}
            </text>
          </g>

          <!-- Courier Marker SVG -->
          <circle 
            v-if="courierLocation"
            :cx="getX(courierLocation.longitude)" 
            :cy="getY(courierLocation.latitude)" 
            r="8" 
            fill="#f43f5e"
            stroke="#fff"
            stroke-width="2"
          />
        </svg>

        <!-- Floating Initial Route Summary Card -->
        <div v-if="!isNavigating && activeStop" class="absolute top-4 left-4 right-4 sm:left-4 sm:right-auto sm:w-96 bg-white/95 backdrop-blur-md border border-slate-200 p-5 rounded-2xl shadow-xl z-20 transition-all duration-300">
          <div class="flex items-start gap-4">
            <div class="p-3 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
              <NavigationIcon class="w-6 h-6" />
            </div>
            <div class="flex-1 min-w-0">
              <span class="text-[9px] uppercase font-mono tracking-widest text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded-full">
                Active Route Plan
              </span>
              <h3 class="text-sm font-black text-slate-800 mt-2 truncate">
                Next: {{ activeStop.school_name }}
              </h3>
              <p class="text-xs text-slate-500 mt-1">
                Total stops remaining: {{ optimizedRoute.length - Math.max(0, activeStopIndex) }}
              </p>
            </div>
          </div>
          
          <button 
            @click="startSimulation"
            class="w-full mt-4 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white text-xs font-bold rounded-xl transition-all shadow-md cursor-pointer border-0"
          >
            <NavigationIcon class="w-4 h-4" />
            <span>Start Navigation (AI Simulator)</span>
          </button>
        </div>

        <!-- Top Guidance Banner (Google Maps style) -->
        <div v-if="isNavigating" class="absolute top-4 left-1/2 -translate-x-1/2 w-[90%] max-w-md bg-emerald-800 text-white rounded-2xl shadow-xl p-4 z-20 flex items-center gap-4 transition-all duration-300">
          <div class="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center text-white shrink-0">
            <ArrowUpLeftIcon v-if="activeDirection === 'left'" class="w-7 h-7" />
            <ArrowUpRightIcon v-if="activeDirection === 'right'" class="w-7 h-7" />
            <CheckCircleIcon v-else-if="activeDirection === 'arrive'" class="w-7 h-7 text-emerald-300" />
            <ArrowUpIcon v-else class="w-7 h-7" />
          </div>
          
          <div class="flex-1 min-w-0">
            <div class="flex items-baseline gap-2">
              <span class="text-xl font-black tracking-tight">{{ formattedDistance }}</span>
            </div>
            <p class="text-sm font-semibold text-emerald-100 truncate mt-0.5">{{ activeInstruction }}</p>
          </div>
        </div>

        <!-- Bottom ETA Card (Google Maps style) -->
        <div v-if="isNavigating" class="absolute bottom-4 left-1/2 -translate-x-1/2 w-[90%] max-w-md bg-white text-slate-800 rounded-2xl shadow-2xl p-4 z-20 flex items-center justify-between border border-slate-100 transition-all duration-300">
          <div class="flex items-center gap-4">
            <button 
              @click="stopSimulation" 
              class="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer border-0"
            >
              <XIcon class="w-5 h-5" />
            </button>
            
            <div>
              <div class="flex items-baseline gap-1">
                <span class="text-2xl font-black text-emerald-600">{{ remainingMinutesVal }}</span>
                <span class="text-xs font-bold text-emerald-600 uppercase">min</span>
              </div>
              <p class="text-xs text-slate-500 font-medium">
                {{ formattedDistance }} • {{ etaTime }}
              </p>
            </div>
          </div>

          <div class="flex flex-col items-end">
            <span class="text-[9px] uppercase font-mono tracking-widest text-slate-400 font-bold">
              AI Co-Pilot GPS
            </span>
            <div class="flex items-center gap-1.5 mt-1 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-100">
              <span class="w-1.5 h-1.5 rounded-full bg-indigo-500 inline-block animate-pulse"></span>
              <span class="text-[9px] font-bold text-indigo-600 font-mono">{{ speedKmh }} km/h</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Courier Tasks, Log & Operations Communication (1 Column) -->
      <div class="lg:col-span-1 flex flex-col bg-white border-t lg:border-t-0 border-slate-200 overflow-y-auto">
        
        <!-- Food Safety & Active Menu Alert -->
        <div v-if="activeMenu" class="p-4 border-b border-slate-200" :class="activeMenu.category === 'Santan' ? 'bg-rose-50/70 border-rose-200' : (activeMenu.category === 'Basah' ? 'bg-amber-50/70 border-amber-200' : 'bg-emerald-50/70 border-emerald-200')">
          <div class="flex items-start gap-3">
            <div class="p-2 rounded-lg shrink-0" :class="activeMenu.category === 'Santan' ? 'bg-rose-500 text-white' : (activeMenu.category === 'Basah' ? 'bg-amber-500 text-white' : 'bg-emerald-500 text-white')">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
              </svg>
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex justify-between items-center">
                <span class="text-[9px] uppercase font-mono tracking-widest font-bold" :class="activeMenu.category === 'Santan' ? 'text-rose-700' : (activeMenu.category === 'Basah' ? 'text-amber-700' : 'text-emerald-700')">
                  Food Safety Alert
                </span>
                <span class="text-[9px] font-mono font-bold bg-white px-2 py-0.5 rounded-full border" :class="activeMenu.category === 'Santan' ? 'text-rose-700 border-rose-200' : (activeMenu.category === 'Basah' ? 'text-amber-700 border-amber-200' : 'text-emerald-700 border-emerald-200')">
                  {{ activeMenu.category }}
                </span>
              </div>
              <h4 class="text-xs font-bold text-slate-800 mt-1 truncate">Menu: {{ activeMenu.suggested_menu }}</h4>
              <p class="text-[10px] text-slate-500 mt-0.5 leading-normal">
                {{ activeMenu.reasoning || 'Ensure meals are kept in a temperature-controlled container and delivered promptly.' }}
              </p>
              <div class="mt-2 flex items-center gap-1.5 text-[9px] font-mono font-bold" :class="activeMenu.category === 'Santan' ? 'text-rose-600' : (activeMenu.category === 'Basah' ? 'text-amber-600' : 'text-emerald-600')">
                <span>Max Shelf Life:</span>
                <span>{{ Math.round((1.0 - activeMenu.epsilon_score) * 180) }} mins</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Active Route Plan Progress -->
        <div class="p-4 border-b border-slate-200 bg-slate-50">
          <h3 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Delivery Stops Progress</h3>
          
          <div v-if="!optimizedRoute.length" class="text-center py-6 text-xs text-slate-400 font-mono">
            No active dispatch route assigned.
          </div>

          <div v-else class="space-y-2 max-h-60 overflow-y-auto pr-1">
            <!-- Starting Depot -->
            <div 
              class="flex gap-3 items-center p-2.5 bg-white border rounded-xl transition-all duration-300" 
              :class="!orderPickedUp ? 'border-indigo-300 ring-2 ring-indigo-50/50' : 'border-emerald-200 bg-emerald-50/20'"
            >
              <span 
                class="w-3 h-3 rounded-full border-2 shrink-0 transition-colors"
                :class="!orderPickedUp ? 'border-indigo-400 bg-amber-500 animate-pulse' : 'border-emerald-500 bg-emerald-500'"
              ></span>
              <div class="flex-1 min-w-0">
                <h4 class="text-xs font-bold text-slate-900 truncate">Start Depot (Central Kitchen)</h4>
                <p class="text-[10px] text-slate-500">Departure Station</p>
              </div>
              <button 
                v-if="!orderPickedUp && isNearDepot"
                @click="confirmDelivery({ isDepotPickup: true })"
                class="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-white text-[10px] font-bold rounded-lg transition-colors cursor-pointer shrink-0"
              >
                Pick Up Orders
              </button>
              <span v-else-if="!orderPickedUp && !isNearDepot" class="text-[10px] font-mono text-slate-400 shrink-0">Navigating...</span>
              <CheckCircleIcon 
                v-else-if="orderPickedUp" 
                class="w-5 h-5 text-emerald-600 shrink-0" 
              />
            </div>

            <!-- School Steps -->
            <div 
              v-for="(step, idx) in optimizedRoute" 
              :key="step.sequence"
              class="flex gap-3 items-center p-2.5 bg-white border transition-all duration-300 rounded-xl"
              :class="activeStopIndex === idx 
                ? 'border-indigo-300 ring-2 ring-indigo-50/50' 
                : (deliveredStops.includes(step.school_id) ? 'border-emerald-200 bg-emerald-50/20' : 'border-slate-200')"
            >
              <!-- Indicator Status Dot -->
              <span 
                class="w-3 h-3 rounded-full border-2 shrink-0 transition-colors"
                :class="activeStopIndex === idx 
                  ? 'border-indigo-400 bg-amber-500 animate-pulse' 
                  : (deliveredStops.includes(step.school_id) ? 'border-emerald-500 bg-emerald-500' : 'border-slate-200 bg-slate-100')"
              ></span>

              <div class="flex-1 min-w-0">
                <div class="flex justify-between items-center">
                  <h4 class="text-xs font-bold text-slate-900 truncate">{{ step.school_name }}</h4>
                  <span class="text-[10px] text-slate-400 font-mono">Stop {{ idx + 1 }}</span>
                </div>
                <p class="text-[10px] text-slate-500 mt-0.5">ETA: {{ step.estimated_minutes }} mins | limit: {{ step.time_window_minutes }}m</p>
              </div>

              <!-- Action Confirmation Button -->
              <button 
                v-if="activeStopIndex === idx && !deliveredStops.includes(step.school_id)"
                @click="confirmDelivery(step)"
                class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold rounded-lg transition-colors cursor-pointer shrink-0"
              >
                Deliver
              </button>

              <CheckCircleIcon 
                v-else-if="deliveredStops.includes(step.school_id)" 
                class="w-5 h-5 text-emerald-600 shrink-0" 
              />
            </div>
          </div>
        </div>

        <!-- WebSocket Team Chat Broadcast -->
        <div class="flex-1 flex flex-col min-h-[300px]">
          <div class="p-3 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
            <span class="text-xs font-bold text-slate-500 uppercase tracking-wider">Team Broadcast Channel</span>
            <span class="text-[9px] font-mono text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full font-bold">
              Reverb Connected
            </span>
          </div>

          <!-- Messages -->
          <div class="flex-1 p-4 overflow-y-auto space-y-2 max-h-64 scrollbar-thin">
            <div v-if="!messages.length" class="h-full flex items-center justify-center text-slate-400 text-xs font-mono text-center">
              Channel standing by. Wait for dispatch orders...
            </div>
            <div 
              v-else
              v-for="msg in messages" 
              :key="msg.id"
              class="text-xs font-mono border-b border-slate-100 pb-2 last:border-0"
            >
              <div class="flex justify-between text-[10px] text-slate-400">
                <span class="font-bold uppercase" :class="msg.sender.includes('Courier') ? 'text-rose-600' : 'text-indigo-600'">
                  {{ msg.sender }}
                </span>
                <span>{{ msg.timestamp }}</span>
              </div>
              <p class="text-slate-800 mt-0.5">{{ msg.message }}</p>
            </div>
          </div>

          <!-- Send Message Input -->
          <form @submit.prevent="sendCourierMessage" class="p-3 border-t border-slate-200 bg-white flex gap-2">
            <input 
              v-model="newMsgText"
              type="text"
              placeholder="Send message to dispatch center..."
              class="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <button 
              type="submit"
              class="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
            >
              Send
            </button>
          </form>
        </div>

      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, shallowRef, watch } from 'vue'
import axios from 'axios'
import { useTenantStore } from '@/stores/tenant'
import { initEcho } from '@/services/echo'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { 
  Compass as CompassIcon, 
  Navigation as NavigationIcon, 
  AlertCircle as AlertCircleIcon, 
  CheckCircle as CheckCircleIcon,
  ExternalLink as ExternalLinkIcon,
  ArrowLeft as ArrowLeftIcon,
  ArrowRight as ArrowRightIcon,
  ArrowUp as ArrowUpIcon,
  ArrowUpLeft as ArrowUpLeftIcon,
  ArrowUpRight as ArrowUpRightIcon,
  X as XIcon
} from 'lucide-vue-next'

const tenantStore = useTenantStore()

const loading = ref(false)
const optimizedRoute = ref([])
const schools = ref([])
const deliveredStops = ref([])
const activeStopIndex = ref(-1)
const activeMenu = ref(null)

// Map states
const mapContainer = ref(null)
const map = shallowRef(null)
const mapError = ref(false)
const mapMarkers = ref([])
const courierMarker = shallowRef(null)
const routeRoadCoords = ref([])
const simulationRoadCoords = ref([])
const simulatorRoadIndex = ref(0)

const useRealGPS = ref(false)
const trackingGPS = ref(false)
const gpsStatus = ref('')
const courierLocation = ref(null)
let watchId = null
const orderPickedUp = ref(false)

const isNearDepot = computed(() => {
  if (!courierLocation.value) return true
  const latDiff = courierLocation.value.latitude - depot.value.latitude
  const lngDiff = courierLocation.value.longitude - depot.value.longitude
  const distance = Math.sqrt(latDiff * latDiff + lngDiff * lngDiff) * 111000
  return distance < 100 // 100 meters
})

const requiresDepotPickup = computed(() => {
  return !orderPickedUp.value && !isNearDepot.value
})

const activeInstruction = ref("Ready to depart. Click 'Start AI Co-Pilot' to begin.")
const activeDirection = ref("straight") // straight, left, right, arrive
const speedKmh = ref(0)
const distanceMetersVal = ref(0)
const remainingMinutesVal = ref(0)

const targetName = computed(() => {
  if (!orderPickedUp.value) {
    return "Central Kitchen Depot (Order Pickup)"
  }
  if (activeStopIndex.value >= 0 && activeStopIndex.value < optimizedRoute.value.length) {
    return optimizedRoute.value[activeStopIndex.value].school_name
  }
  return "Central Kitchen Depot (Return)"
})

const formattedDistance = computed(() => {
  if (distanceMetersVal.value > 1000) {
    return (distanceMetersVal.value / 1000).toFixed(1) + ' km'
  }
  return distanceMetersVal.value + ' m'
})

const etaTime = computed(() => {
  const date = new Date()
  date.setMinutes(date.getMinutes() + remainingMinutesVal.value)
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
})

const calculateBearing = (startLat, startLng, endLat, endLng) => {
  const dLng = (endLng - startLng) * Math.PI / 180
  const lat1 = startLat * Math.PI / 180
  const lat2 = endLat * Math.PI / 180
  
  const y = Math.sin(dLng) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)
  
  let brng = Math.atan2(y, x) * 180 / Math.PI
  return (brng + 360) % 360
}

// Simulation states
const isNavigating = ref(false)
let simulationInterval = null

// WebSockets & Chat states
const echoInstance = ref(null)
const messages = ref([])
const newMsgText = ref('')

const depot = ref({
  latitude: -7.9818,
  longitude: 112.6265
})

const activeStop = computed(() => {
  if (!orderPickedUp.value) {
    return {
      school_name: "Central Kitchen Depot (Order Pickup)",
      estimated_minutes: 0,
      time_window_minutes: 0,
      isDepotPickup: true
    }
  }
  if (activeStopIndex.value >= 0 && activeStopIndex.value < optimizedRoute.value.length) {
    return optimizedRoute.value[activeStopIndex.value]
  }
  return null
})

// Fetch active route log from Laravel Database
const fetchActiveRoute = async () => {
  loading.value = true
  try {
    const laravelUrl = tenantStore.laravelUrl
    const url = tenantStore.userId 
      ? `${laravelUrl}/api/routing/log/latest?courier_id=${tenantStore.userId}`
      : `${laravelUrl}/api/routing/log/latest`
    const res = await axios.get(url, {
      headers: { 'X-API-Key': tenantStore.apiKey }
    })
    
    if (res.data.success && res.data.route) {
      const data = res.data.route
      depot.value = data.waypoints.depot || depot.value
      schools.value = data.waypoints.schools || []
      optimizedRoute.value = data.optimized_route || []
      
      // Calculate where we are based on delivered stops
      determineActiveStop()
      
      // Update UI
      setTimeout(() => {
        initMap()
      }, 100)
    }
  } catch (err) {
    console.error("No active route found on database:", err)
    // Fallback locally
    schools.value = [
      { id: 101, name: 'SDN Kauman 1', latitude: -7.9835, longitude: 112.6280, demand: 45, time_window_minutes: 25.0 },
      { id: 102, name: 'SDN Klojen', latitude: -7.9780, longitude: 112.6310, demand: 60, time_window_minutes: 40.0 },
      { id: 103, name: 'SMPN 1 Malang', latitude: -7.9730, longitude: 112.6295, demand: 80, time_window_minutes: 15.0 }
    ]
    optimizedRoute.value = [
      { school_id: 103, school_name: 'SMPN 1 Malang', sequence: 1, estimated_minutes: 6.5, time_window_minutes: 15.0 },
      { school_id: 101, school_name: 'SDN Kauman 1', sequence: 2, estimated_minutes: 12.0, time_window_minutes: 25.0 },
      { school_id: 102, school_name: 'SDN Klojen', sequence: 3, estimated_minutes: 18.5, time_window_minutes: 40.0 }
    ]
    determineActiveStop()
    setTimeout(() => {
      initMap()
    }, 100)
  } finally {
    loading.value = false
  }
}

const fetchActiveMenu = async () => {
  try {
    const laravelUrl = tenantStore.laravelUrl
    const res = await axios.get(`${laravelUrl}/api/menu/active`, {
      headers: { 'X-API-Key': tenantStore.apiKey }
    })
    if (res.data && res.data.success && res.data.menu) {
      activeMenu.value = res.data.menu
    }
  } catch (err) {
    console.log("No active menu found for courier:", err.message)
  }
}

const determineActiveStop = () => {
  if (deliveredStops.value.length === 0) {
    activeStopIndex.value = 0
  } else {
    // Find first stop index that hasn't been delivered
    const nextIdx = optimizedRoute.value.findIndex(step => !deliveredStops.value.includes(step.school_id))
    activeStopIndex.value = nextIdx !== -1 ? nextIdx : optimizedRoute.value.length
  }
}

// Maplibre initialization
const initMap = () => {
  mapError.value = false
  const loadTimeout = setTimeout(() => {
    if (!map.value || !map.value.loaded()) {
      mapError.value = true
    }
  }, 6000)

  try {
    if (map.value) {
      map.value.remove()
      map.value = null
    }

    map.value = new maplibregl.Map({
      container: 'map',
      style: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
      center: [depot.value.longitude, depot.value.latitude],
      zoom: 14,
      attributionControl: false
    })

    map.value.on('load', () => {
      clearTimeout(loadTimeout)
      mapError.value = false
      updateMapMarkers()
      drawOptimizedRouteOnMap()
      fitMapBounds()
    })

    map.value.on('error', (err) => {
      console.error(err)
      clearTimeout(loadTimeout)
      mapError.value = true
    })
  } catch (err) {
    console.error(err)
    clearTimeout(loadTimeout)
    mapError.value = true
  }
}

const updateMapMarkers = () => {
  if (!map.value || mapError.value) return

  mapMarkers.value.forEach(m => m.remove())
  mapMarkers.value = []

  // Depot
  const depotEl = document.createElement('div')
  depotEl.className = 'w-6 h-6 rounded-full bg-indigo-600 border-2 border-white flex items-center justify-center shadow-lg relative'
  depotEl.innerHTML = '<span class="text-[9px] text-white font-bold font-mono">D</span>'
  
  const depotMarker = new maplibregl.Marker({ element: depotEl })
    .setLngLat([depot.value.longitude, depot.value.latitude])
    .addTo(map.value)
  mapMarkers.value.push(depotMarker)

  // Schools
  schools.value.forEach(s => {
    const sEl = document.createElement('div')
    const markerColor = deliveredStops.value.includes(s.id) 
      ? 'bg-emerald-500' 
      : (s.time_window_minutes <= 25 ? 'bg-rose-500' : 'bg-amber-500')
    sEl.className = `w-5 h-5 rounded-full ${markerColor} border-2 border-white shadow-md flex items-center justify-center cursor-pointer text-white`
    
    // Icon badge
    sEl.innerHTML = `<span class="text-[9px] font-bold">${deliveredStops.value.includes(s.id) ? '✓' : ''}</span>`

    const schoolMarker = new maplibregl.Marker({ element: sEl })
      .setLngLat([s.longitude, s.latitude])
      .setPopup(new maplibregl.Popup({ offset: 15 }).setHTML(`
        <h3 class="text-xs font-bold text-slate-800">${s.name}</h3>
        <p class="text-[10px] text-slate-500">Urgency: ${s.time_window_minutes}m</p>
        <p class="text-[10px] font-bold text-slate-600">Status: ${deliveredStops.value.includes(s.id) ? 'Delivered' : 'Pending'}</p>
      `))
      .addTo(map.value)
    mapMarkers.value.push(schoolMarker)
  })
}

const findClosestIndex = (coords, targetLat, targetLng) => {
  if (!coords || !coords.length) return 0
  let minDistance = Infinity
  let closestIndex = 0
  for (let i = 0; i < coords.length; i++) {
    const pt = coords[i]
    const dLng = pt[0] - targetLng
    const dLat = pt[1] - targetLat
    const dist = dLng * dLng + dLat * dLat
    if (dist < minDistance) {
      minDistance = dist
      closestIndex = i
    }
  }
  return closestIndex
}

const ensureSourceAndLayers = () => {
  if (!map.value || mapError.value) return

  // 1. Completed Route (Gray Casing & Fill)
  if (!map.value.getSource('route-completed')) {
    map.value.addSource('route-completed', {
      type: 'geojson',
      data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [[0,0],[0,0]] } }
    })
  }
  if (!map.value.getLayer('route-line-completed-casing')) {
    map.value.addLayer({
      id: 'route-line-completed-casing',
      type: 'line',
      source: 'route-completed',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 
        'line-color': '#ffffff', 
        'line-width': 7, 
        'line-opacity': 0.7 
      }
    })
  }
  if (!map.value.getLayer('route-line-completed')) {
    map.value.addLayer({
      id: 'route-line-completed',
      type: 'line',
      source: 'route-completed',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 
        'line-color': '#94a3b8', 
        'line-width': 3.8, 
        'line-opacity': 0.6 
      }
    })
  }

  // 2. Remaining Route (Gray Casing & Muted Fill)
  if (!map.value.getSource('route-remaining')) {
    map.value.addSource('route-remaining', {
      type: 'geojson',
      data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [[0,0],[0,0]] } }
    })
  }
  if (!map.value.getLayer('route-line-remaining-casing')) {
    map.value.addLayer({
      id: 'route-line-remaining-casing',
      type: 'line',
      source: 'route-remaining',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 
        'line-color': '#ffffff', 
        'line-width': 7, 
        'line-opacity': 0.7 
      }
    })
  }
  if (!map.value.getLayer('route-line-remaining')) {
    map.value.addLayer({
      id: 'route-line-remaining',
      type: 'line',
      source: 'route-remaining',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 
        'line-color': '#94a3b8', 
        'line-width': 3.8, 
        'line-opacity': 0.6 
      }
    })
  }

  // 3. Active Route (Blue - added LAST so it renders on top of the gray layers!)
  if (!map.value.getSource('route-active')) {
    map.value.addSource('route-active', {
      type: 'geojson',
      data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [[0,0],[0,0]] } }
    })
  }
  if (!map.value.getLayer('route-line-active-casing')) {
    map.value.addLayer({
      id: 'route-line-active-casing',
      type: 'line',
      source: 'route-active',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 
        'line-color': '#ffffff', 
        'line-width': 8, 
        'line-opacity': 0.9 
      }
    })
  }
  if (!map.value.getLayer('route-line-active')) {
    map.value.addLayer({
      id: 'route-line-active',
      type: 'line',
      source: 'route-active',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 
        'line-color': '#1a73e8', 
        'line-width': 4.8, 
        'line-opacity': 1.0 
      }
    })
  }
}

const updateRouteLayersData = () => {
  if (!map.value || mapError.value || !simulationRoadCoords.value.length) return

  // Find index of next active school stop along complete path
  const nextStopIdx = Math.max(0, activeStopIndex.value)
  let nextStopRoadIdx = simulationRoadCoords.value.length - 1

  if (nextStopIdx < optimizedRoute.value.length) {
    const step = optimizedRoute.value[nextStopIdx]
    const school = schools.value.find(s => s.id === step.school_id)
    if (school) {
      nextStopRoadIdx = findClosestIndex(simulationRoadCoords.value, school.latitude, school.longitude)
    }
  }

  // Find index of the starting point for this leg (last delivered stop or depot)
  let lastDeliveredStopRoadIdx = 0
  if (activeStopIndex.value > 0) {
    const prevStep = optimizedRoute.value[activeStopIndex.value - 1]
    const prevSchool = schools.value.find(s => s.id === prevStep.school_id)
    if (prevSchool) {
      lastDeliveredStopRoadIdx = findClosestIndex(simulationRoadCoords.value, prevSchool.latitude, prevSchool.longitude)
    }
  } else if (orderPickedUp.value) {
    // Orders picked up, last stop was the depot
    lastDeliveredStopRoadIdx = findClosestIndex(simulationRoadCoords.value, depot.value.latitude, depot.value.longitude)
  }

  // Find index of courier location along complete path
  let currentRoadIdx = lastDeliveredStopRoadIdx
  if (isNavigating.value) {
    currentRoadIdx = simulatorRoadIndex.value
  } else if (useRealGPS.value && courierLocation.value) {
    currentRoadIdx = findClosestIndex(simulationRoadCoords.value, courierLocation.value.latitude, courierLocation.value.longitude)
  }

  // Clamp currentRoadIdx to the active leg to prevent far-away GPS from collapsing the active path
  if (currentRoadIdx < lastDeliveredStopRoadIdx) {
    currentRoadIdx = lastDeliveredStopRoadIdx
  } else if (currentRoadIdx > nextStopRoadIdx) {
    currentRoadIdx = nextStopRoadIdx
  }

  // Clamp and partition the arrays safely
  const activeStart = currentRoadIdx
  const activeEnd = Math.max(activeStart, nextStopRoadIdx)
  const remainingStart = activeEnd

  // Path already passed disappears completely
  const completedCoords = [] 
  const activeCoords = simulationRoadCoords.value.slice(activeStart, activeEnd + 1)
  const remainingCoords = simulationRoadCoords.value.slice(remainingStart)

  const completedSource = map.value.getSource('route-completed')
  if (completedSource) {
    completedSource.setData({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: completedCoords.length > 1 ? completedCoords : [[0,0],[0,0]]
      }
    })
  }

  const activeSource = map.value.getSource('route-active')
  if (activeSource) {
    activeSource.setData({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: activeCoords.length > 1 ? activeCoords : [[0,0],[0,0]]
      }
    })
  }

  const remainingSource = map.value.getSource('route-remaining')
  if (remainingSource) {
    remainingSource.setData({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: remainingCoords.length > 1 ? remainingCoords : [[0,0],[0,0]]
      }
    })
  }
}

const drawOptimizedRouteOnMap = async () => {
  if (!map.value || mapError.value || !optimizedRoute.value.length) return

  // Start point is courier's location or depot
  const startPt = courierLocation.value 
    ? [courierLocation.value.longitude, courierLocation.value.latitude]
    : [depot.value.longitude, depot.value.latitude]

  // Construct complete loop: start -> Stop 0 -> Stop 1 -> ... -> Depot
  const coords = [startPt]
  if (requiresDepotPickup.value) {
    coords.push([depot.value.longitude, depot.value.latitude])
  }
  optimizedRoute.value.forEach(step => {
    const matchedSchool = schools.value.find(s => s.id === step.school_id)
    if (matchedSchool) {
      coords.push([matchedSchool.longitude, matchedSchool.latitude])
    }
  })
  coords.push([depot.value.longitude, depot.value.latitude])

  let finalCoords = coords
  try {
    const coordsString = coords.map(c => `${c[0]},${c[1]}`).join(';')
    const res = await axios.get(`https://router.project-osrm.org/route/v1/driving/${coordsString}`, {
      params: {
        overview: 'full',
        geometries: 'geojson'
      }
    })
    if (res.data && res.data.routes && res.data.routes[0] && res.data.routes[0].geometry) {
      finalCoords = res.data.routes[0].geometry.coordinates
    }
  } catch (err) {
    console.warn("OSRM routing failed, falling back to straight lines:", err)
  }

  simulationRoadCoords.value = finalCoords
  routeRoadCoords.value = finalCoords

  // Setup the map layers
  ensureSourceAndLayers()

  // Partition and draw completed (gray), active (blue), and remaining (gray) paths
  updateRouteLayersData()
}

const fitMapBounds = () => {
  if (!map.value || mapError.value || !schools.value.length) return
  const bounds = new maplibregl.LngLatBounds()
  bounds.extend([depot.value.longitude, depot.value.latitude])
  schools.value.forEach(s => bounds.extend([s.longitude, s.latitude]))
  map.value.fitBounds(bounds, { padding: 40, maxZoom: 14 })
}

// GPS Location Services
const toggleRealGPS = () => {
  if (useRealGPS.value) {
    // Disable GPS
    useRealGPS.value = false
    trackingGPS.value = false
    gpsStatus.value = ''
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId)
      watchId = null
    }
    drawOptimizedRouteOnMap()
  } else {
    // Enable GPS
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.")
      return
    }
    stopSimulation()
    useRealGPS.value = true
    trackingGPS.value = true
    gpsStatus.value = 'Requesting GPS access...'

    let hasDrawnRoute = false
    watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords
        const prevLoc = courierLocation.value
        courierLocation.value = { latitude, longitude }
        
        let bearing = 0
        if (prevLoc) {
          bearing = calculateBearing(prevLoc.latitude, prevLoc.longitude, latitude, longitude)
        }
        
        gpsStatus.value = `Accuracy: ${Math.round(accuracy)} meters`
        updateCourierMapMarker(latitude, longitude, bearing)
        
        if (map.value && !mapError.value) {
          map.value.setCenter([longitude, latitude])
        }

        if (!hasDrawnRoute) {
          drawOptimizedRouteOnMap().then(() => {
            updateRouteLayersData()
          })
          hasDrawnRoute = true
        } else {
          updateRouteLayersData()
        }
      },
      (error) => {
        console.error("GPS Watch error:", error)
        gpsStatus.value = `GPS Error: ${error.message}. Simulated fallback active.`
        trackingGPS.value = false
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }
}

const updateCourierMapMarker = (lat, lng, bearing = 0) => {
  if (!map.value || mapError.value) return

  if (!courierMarker.value) {
    const el = document.createElement('div')
    el.className = 'w-8 h-8 flex items-center justify-center'
    el.innerHTML = `
      <div class="nav-arrow transition-transform duration-300" style="transform: rotate(${bearing}deg)">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 3L4 21L12 17L20 21L12 3Z" fill="#3b82f6" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        </svg>
      </div>
    `
    courierMarker.value = new maplibregl.Marker({ element: el })
      .setLngLat([lng, lat])
      .addTo(map.value)
  } else {
    courierMarker.value.setLngLat([lng, lat])
    const arrowEl = courierMarker.value.getElement().querySelector('.nav-arrow')
    if (arrowEl) {
      arrowEl.style.transform = `rotate(${bearing}deg)`
    }
  }
}

// GPS Simulation for Testing
const startSimulation = async () => {
  if (isNavigating.value || !optimizedRoute.value.length) return
  isNavigating.value = true
  useRealGPS.value = false
  
  // Use driver's active GPS starting location if it exists, otherwise default to depot
  if (!courierLocation.value) {
    courierLocation.value = { latitude: depot.value.latitude, longitude: depot.value.longitude }
  }
  
  // Recalculate full OSRM path starting from courier's current location
  await drawOptimizedRouteOnMap()
  
  const routePoints = courierLocation.value 
    ? [{ latitude: courierLocation.value.latitude, longitude: courierLocation.value.longitude }]
    : [{ latitude: depot.value.latitude, longitude: depot.value.longitude }]

  if (requiresDepotPickup.value) {
    routePoints.push({ latitude: depot.value.latitude, longitude: depot.value.longitude })
  }
  optimizedRoute.value.forEach(step => {
    const matchedSchool = schools.value.find(s => s.id === step.school_id)
    if (matchedSchool) {
      routePoints.push({ latitude: matchedSchool.latitude, longitude: matchedSchool.longitude })
    }
  })
  routePoints.push({ latitude: depot.value.latitude, longitude: depot.value.longitude })

  let currentSegment = Math.max(0, activeStopIndex.value)
  let currentFrame = 0
  const frames = 40

  simulatorRoadIndex.value = 0
  const hasRoadCoords = simulationRoadCoords.value && simulationRoadCoords.value.length > 0

  broadcastCourierMessage(`Courier simulator started driving route step.`)

  simulationInterval = setInterval(() => {
    if (hasRoadCoords) {
      if (simulatorRoadIndex.value >= simulationRoadCoords.value.length) {
        stopSimulation()
        broadcastCourierMessage(`Courier returned to Central kitchen depot. Simulation run finished.`)
        return
      }
      
      const pt = simulationRoadCoords.value[simulatorRoadIndex.value]
      const lng = pt[0]
      const lat = pt[1]

      // Find rotation angle
      let bearing = 0
      if (simulatorRoadIndex.value > 0 && simulatorRoadIndex.value < simulationRoadCoords.value.length) {
        const prevPt = simulationRoadCoords.value[simulatorRoadIndex.value - 1]
        bearing = calculateBearing(prevPt[1], prevPt[0], lat, lng)
      }

      courierLocation.value = { latitude: lat, longitude: lng }
      updateCourierMapMarker(lat, lng, bearing)

      if (map.value && !mapError.value) {
        map.value.setCenter([lng, lat])
      }

      // Update simulated speed & telemetry
      speedKmh.value = Math.floor(Math.random() * 15) + 30 // 30 - 45 km/h

      // Target calculations
      let targetLat = depot.value.latitude
      let targetLng = depot.value.longitude
      if (activeStopIndex.value < optimizedRoute.value.length) {
        const currentStop = optimizedRoute.value[activeStopIndex.value]
        const matchedSchool = schools.value.find(s => s.id === currentStop.school_id)
        if (matchedSchool) {
          targetLat = matchedSchool.latitude
          targetLng = matchedSchool.longitude
        }
      }
      
      const latDiff = targetLat - lat
      const lngDiff = targetLng - lng
      const distanceMeters = Math.round(Math.sqrt(latDiff * latDiff + lngDiff * lngDiff) * 111000)
      
      // Update reactive variables
      distanceMetersVal.value = distanceMeters
      remainingMinutesVal.value = Math.max(1, Math.round(distanceMeters / 500))

      // Periodic Telemetry Update
      if (simulatorRoadIndex.value % 60 === 0 && simulatorRoadIndex.value > 0) {
        broadcastCourierMessage(`TELEMETRY UPDATE: Courier en route to ${targetName.value} at ${speedKmh.value} km/h. Distance to next stop: ${distanceMeters}m.`)
      }

      // Turn instructions generator
      if (distanceMeters > 600) {
        activeInstruction.value = `Continue straight on main road toward ${targetName.value}.`
        activeDirection.value = "straight"
      } else if (distanceMeters > 300 && distanceMeters <= 600) {
        activeInstruction.value = `In ${distanceMeters - 100}m, turn left onto next intersection.`
        activeDirection.value = "left"
      } else if (distanceMeters > 100 && distanceMeters <= 300) {
        activeInstruction.value = `In ${distanceMeters}m, turn right toward ${targetName.value}.`
        activeDirection.value = "right"
      } else if (distanceMeters > 30 && distanceMeters <= 100) {
        activeInstruction.value = `Approaching ${targetName.value}. Prepare to arrive.`
        activeDirection.value = "straight"
      } else {
        if (!orderPickedUp.value) {
          activeInstruction.value = `Arrived at Central Kitchen Depot. Please confirm pickup.`
        } else {
          activeInstruction.value = `Arrived at ${targetName.value}. Confirm delivery to proceed.`
        }
        activeDirection.value = "arrive"
      }

      // Depot arrival pause logic
      if (!orderPickedUp.value) {
        const dLat = depot.value.latitude - lat
        const dLng = depot.value.longitude - lng
        if (Math.abs(dLat) < 0.0005 && Math.abs(dLng) < 0.0005) {
          confirmDelivery({ isDepotPickup: true })
          return
        }
      }

      // Auto-advance active stop based on proximity
      if (activeStopIndex.value < optimizedRoute.value.length) {
        const nextStop = optimizedRoute.value[activeStopIndex.value]
        const matchedSchool = schools.value.find(s => s.id === nextStop.school_id)
        if (matchedSchool) {
          const sLatDiff = Math.abs(lat - matchedSchool.latitude)
          const sLngDiff = Math.abs(lng - matchedSchool.longitude)
          if (sLatDiff < 0.0005 && sLngDiff < 0.0005 && orderPickedUp.value) {
            confirmDelivery(nextStop)
            updateRouteLayersData() // Trigger dynamic route re-drawing on arrival
          }
        }
      }

      // Update route layers data dynamically
      updateRouteLayersData()

      simulatorRoadIndex.value++
    } else {
      // Fallback straight-line segment animation
      if (currentSegment >= routePoints.length - 1) {
        stopSimulation()
        broadcastCourierMessage(`Courier returned to Central kitchen depot. Simulation run finished.`)
        return
      }

      const startNode = routePoints[currentSegment]
      const endNode = routePoints[currentSegment + 1]

      const ratio = currentFrame / frames
      const lat = startNode.latitude + (endNode.latitude - startNode.latitude) * ratio
      const lng = startNode.longitude + (endNode.longitude - startNode.longitude) * ratio

      const bearing = calculateBearing(startNode.latitude, startNode.longitude, endNode.latitude, endNode.longitude)

      courierLocation.value = { latitude: lat, longitude: lng }
      updateCourierMapMarker(lat, lng, bearing)

      if (map.value && !mapError.value) {
        map.value.setCenter([lng, lat])
      }

      // Periodic Telemetry Update
      if (currentFrame > 0 && currentFrame % 15 === 0) {
        broadcastCourierMessage(`TELEMETRY UPDATE: Courier simulating fallback route at 35 km/h. Bearing: ${Math.round(bearing)}°.`)
      }

      // Depot arrival pause logic
      if (!orderPickedUp.value) {
        const dLat = depot.value.latitude - lat
        const dLng = depot.value.longitude - lng
        if (Math.abs(dLat) < 0.0005 && Math.abs(dLng) < 0.0005) {
          confirmDelivery({ isDepotPickup: true })
          return
        }
      }

      currentFrame++
      if (currentFrame > frames) {
        // Auto confirm delivery if arriving at a school
        if (orderPickedUp.value && currentSegment >= 1 && currentSegment <= optimizedRoute.value.length) {
          const finishedStop = optimizedRoute.value[currentSegment - 1]
          if (finishedStop) {
            confirmDelivery(finishedStop)
          }
        }
        
        currentSegment++
        currentFrame = 0
        
        // Auto highlight active stop in list
        if (currentSegment <= optimizedRoute.value.length) {
          determineActiveStop()
        }
      }
    }
  }, 120)
}

const stopSimulation = () => {
  if (simulationInterval) clearInterval(simulationInterval)
  isNavigating.value = false
  courierLocation.value = null
  speedKmh.value = 0
  activeInstruction.value = "Ready to depart. Click 'Start AI Co-Pilot' to begin."
  activeDirection.value = "straight"
  if (courierMarker.value) {
    courierMarker.value.remove()
    courierMarker.value = null
  }
  // Reset route drawing starting from depot
  drawOptimizedRouteOnMap()
}

// Open Google Maps route navigation
const openInGoogleMaps = (stop) => {
  const url = `https://www.google.com/maps/dir/?api=1&origin=${depot.value.latitude},${depot.value.longitude}&destination=${stop.latitude},${stop.longitude}&travelmode=driving`
  window.open(url, '_blank')
}

// Deliver Meal & Broadcast
const confirmDelivery = async (step) => {
  if (step.isDepotPickup) {
    orderPickedUp.value = true
    const logMsg = `Courier picked up orders at Central Kitchen Depot.`
    broadcastCourierMessage(logMsg)
    
    // Resume simulation toward first stop
    if (optimizedRoute.value.length) {
      activeInstruction.value = `Head towards ${optimizedRoute.value[0].school_name}`
      activeDirection.value = "straight"
    } else {
      activeInstruction.value = `Orders picked up. Awaiting delivery route.`
      activeDirection.value = "straight"
    }
    speedKmh.value = 35 // Restore speed
    updateRouteLayersData()
    return
  }

  if (deliveredStops.value.includes(step.school_id)) return
  
  deliveredStops.value.push(step.school_id)
  updateMapMarkers()
  determineActiveStop()
  updateRouteLayersData() // Redraw sequential route lines

  const logMsg = `Courier confirmed meal delivery at ${step.school_name}. Standard requirements satisfied.`
  broadcastCourierMessage(logMsg)
}

const broadcastCourierMessage = async (msgText) => {
  messages.value.unshift({
    id: Date.now() + Math.random(),
    message: msgText,
    sender: 'Courier GPS Log',
    timestamp: new Date().toLocaleTimeString()
  })

  try {
    const laravelUrl = tenantStore.laravelUrl
    await axios.post(`${laravelUrl}/api/chat/broadcast`, {
      message: msgText,
      sender: 'Courier'
    }, {
      headers: { 'X-API-Key': tenantStore.apiKey }
    })
  } catch (err) {
    console.error("Telemetry message broadcast failed:", err)
  }
}

const sendCourierMessage = async () => {
  if (!newMsgText.value) return
  const text = newMsgText.value
  newMsgText.value = ''

  try {
    const laravelUrl = tenantStore.laravelUrl
    await axios.post(`${laravelUrl}/api/chat/broadcast`, {
      message: text,
      sender: 'Courier'
    }, {
      headers: { 'X-API-Key': tenantStore.apiKey }
    })
  } catch (err) {
    console.error("Failed to send message:", err)
  }
}

// WebSockets Listeners setup
onMounted(() => {
  fetchActiveRoute()
  fetchActiveMenu()
})

watch(() => tenantStore.tenantId, (newId) => {
  if (newId && tenantStore.apiKey && !echoInstance.value) {
    try {
      const echo = initEcho(tenantStore.apiKey, newId, tenantStore.laravelUrl)
      echoInstance.value = echo

      echo.private(`tenant.${newId}`)
        .listen('.realtime.notification', (e) => {
          const alreadyExists = messages.value.some(m => m.message === e.message && m.timestamp === new Date(e.data.timestamp).toLocaleTimeString())
          if (!alreadyExists) {
            messages.value.unshift({
              id: Date.now() + Math.random(),
              message: e.message,
              sender: e.data.sender || 'Dispatcher Alert',
              timestamp: new Date(e.data.timestamp || Date.now()).toLocaleTimeString()
            })
            if (messages.value.length > 50) messages.value.pop()
          }
        })
    } catch (e) {
      console.warn("Websocket connection skipped:", e)
    }
  }
}, { immediate: true })

onUnmounted(() => {
  stopSimulation()
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId)
  }
  if (map.value) {
    map.value.remove()
  }
  if (echoInstance.value) {
    try {
      echoInstance.value.disconnect()
    } catch (e) {
      console.warn("Echo close failure:", e)
    }
  }
})

// Math helpers for SVG fallbacks
const minLat = computed(() => Math.min(depot.value.latitude, ...schools.value.map(s => s.latitude)) - 0.002)
const maxLat = computed(() => Math.max(depot.value.latitude, ...schools.value.map(s => s.latitude)) + 0.002)
const minLng = computed(() => Math.min(depot.value.longitude, ...schools.value.map(s => s.longitude)) - 0.002)
const maxLng = computed(() => Math.max(depot.value.longitude, ...schools.value.map(s => s.longitude)) + 0.002)

const getX = (lng) => {
  if (maxLng.value === minLng.value) return 200
  return 40 + ((lng - minLng.value) / (maxLng.value - minLng.value)) * 320
}

const getY = (lat) => {
  if (maxLat.value === minLat.value) return 200
  return 360 - ((lat - minLat.value) / (maxLat.value - minLat.value)) * 320
}

const getMarkerColor = (school) => {
  if (school.time_window_minutes <= 25) return 'rgb(244, 63, 94)'
  if (school.time_window_minutes <= 45) return 'rgb(245, 158, 11)'
  return 'rgb(16, 185, 129)'
}

const optimizedPathString = computed(() => {
  if (!optimizedRoute.value.length) return ''
  let points = [`M ${getX(depot.value.longitude)} ${getY(depot.value.latitude)}`]
  optimizedRoute.value.forEach(step => {
    const matchedSchool = schools.value.find(s => s.id === step.school_id)
    if (matchedSchool) {
      points.push(`L ${getX(matchedSchool.longitude)} ${getY(matchedSchool.latitude)}`)
    }
  })
  points.push(`L ${getX(depot.value.longitude)} ${getY(depot.value.latitude)}`)
  return points.join(' ')
})
</script>

<style scoped>
.scrollbar-thin::-webkit-scrollbar {
  width: 4px;
}
.scrollbar-thin::-webkit-scrollbar-track {
  background: #f1f5f9;
}
.scrollbar-thin::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 2px;
}
</style>
