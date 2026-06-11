<template>
  <div class="space-y-6">
    <!-- Main Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      <!-- Input Panel (Glassmorphic) -->
      <div class="lg:col-span-1 glass-card p-6 flex flex-col justify-between relative">
        <!-- Tab Switcher -->
        <div class="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200/60 mb-4 shrink-0">
          <button
            type="button"
            @click="activeTab = 'locations'"
            class="py-1 text-[10px] font-bold rounded-lg border transition-all duration-200 cursor-pointer"
            :class="activeTab === 'locations'
              ? 'bg-white text-indigo-600 border-slate-200 shadow-sm'
              : 'bg-transparent text-slate-500 border-transparent hover:text-slate-800'"
          >
            Locations &amp; Depot
          </button>
          <button
            type="button"
            @click="activeTab = 'menu_courier'"
            class="py-1 text-[10px] font-bold rounded-lg border transition-all duration-200 cursor-pointer"
            :class="activeTab === 'menu_courier'
              ? 'bg-white text-indigo-600 border-slate-200 shadow-sm'
              : 'bg-transparent text-slate-500 border-transparent hover:text-slate-800'"
          >
            Today's Menu &amp; Courier
          </button>
        </div>

        <!-- Tab Content -->
        <div class="flex-1 overflow-y-auto max-h-[460px] pr-1">
          <!-- Locations & Depot Tab -->
          <div v-if="activeTab === 'locations'" class="space-y-4">
            <div>
              <h2 class="text-sm font-bold text-slate-800 mb-1">Central Hub (Depot)</h2>
              <p class="text-[10px] text-slate-500">Specify the dispatch kitchen coordinates</p>
            </div>

            <div>
              <label class="text-[10px] font-semibold text-slate-600 uppercase">Search Depot Address</label>
              <div class="flex gap-2 mt-1">
                <input 
                  v-model="depotAddressQuery" 
                  type="text" 
                  placeholder="e.g. Jl. Raya Ijen No. 3, Malang"
                  class="flex-1 input-glass text-xs"
                  @keyup.enter="searchDepotAddress"
                  :disabled="isNavigating"
                />
                <button 
                  @click="searchDepotAddress"
                  class="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  type="button"
                  :disabled="isNavigating"
                >
                  Search
                </button>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="text-[10px] font-semibold text-slate-600 uppercase">Latitude</label>
                <input 
                  v-model.number="depot.latitude" 
                  type="number" step="0.0001"
                  class="w-full mt-1 input-glass text-xs"
                  @change="onLocationChange"
                  :disabled="isNavigating"
                />
              </div>
              <div>
                <label class="text-[10px] font-semibold text-slate-600 uppercase">Longitude</label>
                <input 
                  v-model.number="depot.longitude" 
                  type="number" step="0.0001"
                  class="w-full mt-1 input-glass text-xs"
                  @change="onLocationChange"
                  :disabled="isNavigating"
                />
              </div>
            </div>

            <div class="flex items-center justify-between border-t border-slate-100 pt-3">
              <div>
                <h2 class="text-sm font-bold text-slate-800 mb-0.5">Delivery Locations</h2>
                <p class="text-[10px] text-slate-500">Schools to receive hot meal deliveries</p>
              </div>
              <button 
                @click="addDefaultSchools"
                class="text-xs text-indigo-400 hover:text-indigo-300 font-semibold transition-colors cursor-pointer"
                :disabled="isNavigating"
              >
                Reset Defaults
              </button>
            </div>

            <!-- Add School Quick Form -->
            <div class="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
              <div>
                <label class="text-[10px] font-semibold text-slate-500 uppercase">Search Address</label>
                <div class="flex gap-2 mt-1">
                  <input 
                    v-model="schoolAddressQuery" 
                    type="text" 
                    placeholder="e.g. SDN Klojen, Malang"
                    class="flex-1 input-glass text-xs"
                    @keyup.enter="searchSchoolAddress"
                    :disabled="isNavigating"
                  />
                  <button 
                    @click="searchSchoolAddress"
                    class="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold rounded-lg border border-slate-200 transition-colors cursor-pointer"
                    type="button"
                    :disabled="isNavigating"
                  >
                    Search
                  </button>
                </div>
              </div>

              <div>
                <label class="text-[10px] font-semibold text-slate-500 uppercase">School Name</label>
                <input 
                  v-model="newSchool.name" 
                  type="text" 
                  placeholder="School Name"
                  class="w-full mt-1 input-glass text-xs"
                  :disabled="isNavigating"
                />
              </div>
              <div class="grid grid-cols-3 gap-2">
                <input 
                  v-model.number="newSchool.latitude" 
                  type="number" step="0.0001" placeholder="Lat"
                  class="px-2 py-1.5 input-glass text-xs"
                  :disabled="isNavigating"
                />
                <input 
                  v-model.number="newSchool.longitude" 
                  type="number" step="0.0001" placeholder="Lng"
                  class="px-2 py-1.5 input-glass text-xs"
                  :disabled="isNavigating"
                />
                <input 
                  v-model.number="newSchool.time_window" 
                  type="number" placeholder="Urgency Min"
                  class="px-2 py-1.5 input-glass text-xs"
                  :disabled="isNavigating"
                />
              </div>
              <button 
                @click="addSchool"
                class="w-full py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg border border-slate-200 transition-colors cursor-pointer"
                :disabled="isNavigating"
              >
                Add Delivery Point
              </button>
            </div>

            <!-- School List -->
            <div class="space-y-2">
              <div 
                v-for="(s, index) in schools" 
                :key="index"
                class="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100"
              >
                <div>
                  <h4 class="text-xs font-bold text-slate-700">{{ s.name }}</h4>
                  <p class="text-[10px] text-slate-500 font-mono mt-0.5">
                    L: {{ s.latitude }}, {{ s.longitude }} | 
                    <span :class="activeMenu ? 'text-amber-600 font-bold' : 'text-slate-500'">
                      {{ activeMenu ? Math.max(1, Math.round(s.time_window_minutes * (1.0 - activeMenu.epsilon_score))) : s.time_window_minutes }}m
                    </span>
                    limit {{ activeMenu ? '(adjusted)' : '' }}
                  </p>
                </div>
                <button 
                  @click="removeSchool(index)"
                  class="p-1 hover:text-rose-500 text-slate-400 transition-colors cursor-pointer"
                  :disabled="isNavigating"
                >
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <!-- Today's Menu & Courier Tab -->
          <div v-else class="space-y-4">
            <!-- Today's Menu Card -->
            <div class="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
              <div>
                <h3 class="text-xs font-bold text-slate-800 mb-1">Today's Menu</h3>
                <p class="text-[10px] text-slate-500">Set the menu to evaluate dynamic shelf-life limits.</p>
              </div>
              <div class="flex gap-2">
                <input 
                  v-model="todayMenu" 
                  type="text" 
                  placeholder="e.g. Opor Ayam Santan"
                  class="flex-1 input-glass text-xs"
                  :disabled="analyzingMenu"
                />
                <button 
                  @click="analyzeMenuShelfLife"
                  class="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  type="button"
                  :disabled="analyzingMenu || !todayMenu.trim()"
                >
                  Analyze
                </button>
              </div>

              <!-- Active Menu Details -->
              <div v-if="activeMenu" class="p-3 bg-white rounded-lg border border-slate-200/60 shadow-sm space-y-2">
                <div class="flex justify-between items-center">
                  <span class="text-xs font-bold text-slate-800 truncate max-w-[150px]">{{ activeMenu.suggested_menu }}</span>
                  <span 
                    class="text-[9px] px-2 py-0.5 rounded-full font-mono font-bold"
                    :class="activeMenu.category === 'Santan' 
                      ? 'bg-rose-50 text-rose-700 border border-rose-200' 
                      : (activeMenu.category === 'Basah' 
                        ? 'bg-amber-50 text-amber-700 border border-amber-200' 
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200')"
                  >
                    {{ activeMenu.category }}
                  </span>
                </div>
                <div class="flex justify-between items-center text-[10px] font-mono text-slate-500">
                  <span>Epsilon Score:</span>
                  <span class="text-slate-800 font-bold">{{ activeMenu.epsilon_score }}</span>
                </div>
                <div class="flex justify-between items-center text-[10px] font-mono text-slate-500">
                  <span>Shelf-life:</span>
                  <span class="font-bold" :class="activeMenu.epsilon_score >= 0.8 ? 'text-rose-600' : 'text-emerald-600'">
                    {{ Math.round((1.0 - activeMenu.epsilon_score) * 180) }} mins max
                  </span>
                </div>
                <p class="text-[9px] text-slate-600 italic mt-1 leading-normal font-sans">
                  {{ activeMenu.reasoning }}
                </p>
              </div>
            </div>

            <!-- Courier Assignment Card -->
            <div class="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-3">
              <div>
                <h3 class="text-xs font-bold text-slate-800 mb-1">Courier Assignment</h3>
                <p class="text-[10px] text-slate-500">Assign a courier to receive this delivery run.</p>
              </div>
              
              <div>
                <label class="text-[10px] font-semibold text-slate-500 uppercase">Select Courier</label>
                <select 
                  v-model="selectedCourierId" 
                  class="w-full mt-1 input-glass text-xs font-medium"
                >
                  <option :value="null">-- Select Courier (Global Run) --</option>
                  <option v-for="c in couriers" :key="c.id" :value="c.id">
                    {{ c.name }}
                  </option>
                </select>
              </div>

              <!-- Schools Checklist -->
              <div v-if="selectedCourierId" class="space-y-2 mt-2">
                <div class="flex justify-between items-center">
                  <label class="text-[10px] font-semibold text-slate-500 uppercase">Assign Locations</label>
                  <button 
                    @click="selectAllSchools"
                    class="text-[9px] text-indigo-600 hover:text-indigo-550 font-bold transition-colors"
                  >
                    Select All
                  </button>
                </div>
                <div class="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  <div 
                    v-for="s in schools" 
                    :key="s.id"
                    class="flex items-center gap-2.5 p-2 bg-white rounded-lg border border-slate-200/60 hover:bg-slate-50 cursor-pointer shadow-sm"
                    @click="assignedSchools[s.id] = !assignedSchools[s.id]"
                  >
                    <input 
                      type="checkbox" 
                      v-model="assignedSchools[s.id]"
                      class="rounded border-slate-300 text-indigo-600 focus:ring-0 cursor-pointer"
                      @click.stop
                    />
                    <div class="min-w-0 flex-1">
                      <p class="text-xs text-slate-700 font-semibold truncate">{{ s.name }}</p>
                      <p class="text-[9px] text-slate-600 font-mono mt-0.5">
                        Demand: {{ s.demand }} | 
                        {{ activeMenu ? Math.max(1, Math.round(s.time_window_minutes * (1.0 - activeMenu.epsilon_score))) : s.time_window_minutes }}m limit
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <button 
          @click="optimizeRoute"
          :disabled="loading || schools.length === 0 || isNavigating"
          class="btn-primary w-full py-2.5 text-sm mt-4 shrink-0 bg-gradient-to-r from-[rgb(var(--theme-primary))] to-[rgb(var(--theme-secondary))] hover:opacity-90 disabled:opacity-30 text-white font-semibold rounded-xl transition-all duration-300 shadow-xl cursor-pointer"
        >
          <span v-if="loading" class="flex items-center justify-center gap-2">
            <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
            </svg>
            AI Optimizing Route...
          </span>
          <span v-else class="flex items-center justify-center gap-2">
            {{ selectedCourierId ? 'Calculate & Assign Courier Route →' : 'Calculate Optimized Fleet Route →' }}
          </span>
        </button>
      </div>

      <!-- Route Visualizer (Glassmorphic) -->
      <div class="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
        
        <!-- Interactive Map / SVG visualization -->
        <div class="p-6 glass-card flex flex-col justify-between">
          <div>
            <h2 class="text-lg font-bold text-slate-800 mb-1">Route Network Visualization</h2>
            <p class="text-xs text-slate-500">AI-computed Inverse Urgency dispatcher mapping</p>
          </div>

          <!-- MAP AREA -->
          <div class="my-6 relative bg-slate-900 border border-slate-800 rounded-xl h-80 overflow-hidden shadow-inner">
            <!-- Map Container -->
            <div v-show="!mapError" id="map" ref="mapContainer" class="w-full h-full rounded-xl"></div>

            <!-- Map Error Overlay (Glassmorphism Fallback) -->
            <div v-if="mapError" class="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-50/90 backdrop-blur-md z-20 border border-red-200">
              <span class="text-xs font-semibold text-rose-600">Map Tile Server Offline</span>
              <p class="text-[10px] text-slate-600 mt-2 max-w-[240px]">
                The local map tile server (localhost:8090) is unreachable. Falling back to schematic SVG view.
              </p>
              <button 
                @click="retryMap" 
                class="mt-4 px-4 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 text-[10px] font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Retry Connection
              </button>
            </div>

            <!-- Schematic SVG View (Visible when mapError is true) -->
            <svg v-if="mapError" class="w-full h-full" viewBox="0 0 400 400">
              <!-- Grid background -->
              <defs>
                <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,255,255,0.03)" stroke-width="1"/>
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />

              <!-- Connections (Unoptimized) -->
              <g v-if="!optimizedRoute.length">
                <line 
                  v-for="(s, idx) in schools" 
                  :key="'unopt-'+idx"
                  :x1="getX(depot.longitude)" 
                  :y1="getY(depot.latitude)"
                  :x2="getX(s.longitude)" 
                  :y2="getY(s.latitude)"
                  stroke="rgba(255, 255, 255, 0.12)"
                  stroke-width="1.5"
                  stroke-dasharray="3 3"
                />
              </g>

              <!-- Connection (Optimized Path) -->
              <g v-if="optimizedRoute.length">
                <path 
                  :d="optimizedPathString"
                  fill="none"
                  stroke="url(#routeGradient)"
                  stroke-width="3"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="route-path"
                />
                
                <!-- Linear Gradient for path -->
                <linearGradient id="routeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" :stop-color="`rgb(${tenantStore.brandingConfig.primary_color})`" />
                  <stop offset="100%" :stop-color="`rgb(${tenantStore.brandingConfig.secondary_color})`" />
                </linearGradient>
              </g>

              <!-- Depot Marker -->
              <circle 
                :cx="getX(depot.longitude)" 
                :cy="getY(depot.latitude)" 
                r="8" 
                fill="rgb(99, 102, 241)"
              />
              <circle 
                :cx="getX(depot.longitude)" 
                :cy="getY(depot.latitude)" 
                r="16" 
                fill="none"
                stroke="rgb(99, 102, 241)"
                stroke-width="1"
                class="animate-ping opacity-30"
              />

              <!-- School Markers -->
              <g v-for="(s, idx) in schools" :key="'marker-'+idx">
                <circle 
                  :cx="getX(s.longitude)" 
                  :cy="getY(s.latitude)" 
                  r="6" 
                  :fill="getMarkerColor(s)"
                />
                <!-- Labels -->
                <text 
                  :x="getX(s.longitude)" 
                  :y="getY(s.latitude) - 10" 
                  text-anchor="middle" 
                  fill="#cbd5e1" 
                  font-size="9" 
                  font-family="monospace"
                >
                  {{ s.name }}
                </text>
              </g>

              <!-- Simulated Courier Marker (SVG Fallback) -->
              <circle 
                v-if="isNavigating && courierLocation"
                :cx="getX(courierLocation.longitude)" 
                :cy="getY(courierLocation.latitude)" 
                r="7" 
                fill="#f43f5e"
                stroke="#fff"
                stroke-width="1.5"
              />
            </svg>

            <!-- Legend Overlay -->
            <div v-if="mapError" class="absolute bottom-3 left-3 bg-slate-900/95 border border-slate-800 px-2.5 py-1.5 rounded-lg flex items-center gap-3 text-[9px] font-mono text-slate-300">
              <div class="flex items-center gap-1">
                <span class="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block"></span>
                <span>Depot</span>
              </div>
              <div class="flex items-center gap-1">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                <span>Low Risk</span>
              </div>
              <div class="flex items-center gap-1">
                <span class="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block"></span>
                <span>Urgent</span>
              </div>
            </div>
          </div>

          <div class="text-slate-500 text-xs text-center border-t border-slate-100 pt-3">
            {{ mapError ? 'Map projection scaled dynamically to fit coordinates.' : 'Interactive offline vector map loaded.' }}
          </div>
        </div>

        <!-- Optimized Dispatch Plan Output & Live Tracking Console -->
        <div class="p-6 glass-card flex flex-col justify-between">
          <div>
            <h2 class="text-lg font-bold text-slate-800 mb-1">Optimized Sequence</h2>
            <p class="text-xs text-slate-500">Inverse Urgency sequence with live transit statuses</p>
          </div>

          <!-- GPS Simulator Control Box -->
          <div v-if="optimizedRoute.length" class="mt-4 p-3 bg-slate-50 border border-slate-200/60 rounded-xl space-y-2">
            <div class="flex justify-between items-center text-xs font-mono">
              <span class="text-slate-500">Courier Navigation Status:</span>
              <span 
                :class="isNavigating ? 'text-indigo-600 animate-pulse font-bold' : 'text-slate-500'"
              >
                {{ isNavigating ? 'ACTIVE TRANSIT' : 'STANDBY' }}
              </span>
            </div>
            
            <div v-if="isNavigating && courierLocation" class="text-[10px] text-slate-600 font-mono space-y-1">
              <div>Target Stop: <span class="text-slate-800 font-bold">{{ courierLocation.targetName }}</span></div>
              <div>Heading: <span class="text-slate-800 font-bold">{{ Math.round(courierLocation.bearing) }}°</span></div>
              <div class="w-full bg-slate-200 h-1.5 rounded overflow-hidden mt-1">
                <div 
                  class="bg-indigo-600 h-full transition-all duration-300"
                  :style="{ width: `${(activeStopIndex / (optimizedRoute.length + 1)) * 100}%` }"
                ></div>
              </div>
            </div>

            <button 
              @click="isNavigating ? cancelNavigation() : startNavigation()"
              class="w-full py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer"
              :class="isNavigating 
                ? 'bg-rose-50 border-rose-200 hover:bg-rose-100 text-rose-700' 
                : 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100 text-indigo-700'"
            >
              {{ isNavigating ? 'Abort Live Courier Run' : 'Start Live GPS Delivery Run' }}
            </button>
          </div>

          <!-- Empty State -->
          <div v-if="!optimizedRoute.length" class="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl my-6">
            <p class="text-xs font-mono text-slate-500">No active routing plan.</p>
            <p class="text-[10px] mt-1">Configure schools and trigger optimization above.</p>
          </div>

          <!-- Optimized Path Steps -->
          <div v-else class="my-4 space-y-3 flex-1 overflow-y-auto max-h-56 pr-1">
            <!-- Depot start -->
            <div class="flex gap-3 items-start relative pl-6 pb-2 border-l border-slate-200">
              <span 
                class="absolute left-0 top-1 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-md transition-colors"
                :class="activeStopIndex === 0 ? 'bg-indigo-500 animate-ping' : (activeStopIndex > 0 ? 'bg-slate-400' : 'bg-indigo-500')"
              ></span>
              <div class="flex-1 p-2.5 bg-indigo-50 border border-indigo-100 rounded-xl">
                <span class="text-[9px] uppercase font-mono tracking-widest text-indigo-600 font-bold">Start Depot</span>
                <h4 class="text-xs font-bold text-slate-800 mt-0.5">Central Feeding Kitchen</h4>
                <p class="text-[10px] text-slate-600 mt-1">Departure: 0.0 minutes</p>
              </div>
            </div>

            <!-- Schools -->
            <div 
              v-for="(step, index) in optimizedRoute" 
              :key="step.sequence"
              class="flex gap-3 items-start relative pl-6 pb-2 border-l border-slate-200 last:border-0"
            >
              <span 
                class="absolute left-0 top-1 -translate-x-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-md transition-all duration-300"
                :class="activeStopIndex === index + 1 
                  ? 'bg-amber-500 animate-ping' 
                  : (activeStopIndex > index + 1 ? 'bg-emerald-500' : 'bg-slate-300')"
              ></span>
              <div 
                class="flex-1 p-2.5 border rounded-xl transition-all duration-300"
                :class="activeStopIndex === index + 1 
                  ? 'bg-amber-50 border-amber-100' 
                  : (activeStopIndex > index + 1 ? 'bg-emerald-50 border-emerald-100' : 'bg-slate-50 border-slate-100')"
              >
                <div class="flex justify-between items-center">
                  <span 
                    class="text-[9px] uppercase font-mono tracking-widest font-semibold"
                    :class="activeStopIndex === index + 1 
                      ? 'text-amber-700' 
                      : (activeStopIndex > index + 1 ? 'text-emerald-700' : 'text-slate-500')"
                  >
                    {{ activeStopIndex > index + 1 ? 'Delivered Stop' : 'Delivery Stop' }} {{ step.sequence }}
                  </span>
                  <span class="text-[10px] text-slate-500 font-mono">
                    ID: #{{ step.school_id }}
                  </span>
                </div>
                <h4 class="text-xs font-bold text-slate-800 mt-0.5">{{ step.school_name }}</h4>
                <p class="text-[10px] text-slate-600 mt-1 font-mono">
                  Estimated ETA: {{ step.estimated_minutes }} mins
                </p>
              </div>
            </div>
          </div>

          <!-- Bottom stats -->
          <div class="border-t border-slate-100 pt-3 flex justify-between text-xs text-slate-500 font-mono">
            <div>Total Stops: {{ totalStops }}</div>
            <div>Compute time: {{ computeTime }} ms</div>
          </div>
        </div>

      </div>
    </div>

    <!-- Operations Hub - Real-time WebSocket Log & Chat -->
    <div class="grid grid-cols-1 gap-6">
      <div class="p-6 glass-card">
        <div class="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
          <div>
            <h2 class="text-base font-bold text-slate-800">Operations Hub</h2>
            <p class="text-xs text-slate-500">Real-time WebSocket telemetry logs & team dispatch broadcast channel</p>
          </div>
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
            <span class="text-[10px] font-mono text-emerald-600 font-semibold uppercase tracking-wider">
              Connected to Reverb WebSockets
            </span>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <!-- Chat box log (2 cols) -->
          <div class="md:col-span-2 flex flex-col justify-between h-64 bg-slate-50 border border-slate-200/60 rounded-xl p-4">
            <!-- Scrollable Messages -->
            <div class="flex-1 overflow-y-auto space-y-2 pr-2 scrollbar-thin">
              <div v-if="!notifications.length" class="h-full flex items-center justify-center text-slate-400 text-xs font-mono">
                WebSockets standby. Waiting for telemetry updates or dispatch broadcasts...
              </div>
              <div 
                v-else
                v-for="log in notifications" 
                :key="log.id"
                class="text-xs font-mono border-b border-slate-100 pb-1.5 last:border-0"
              >
                <div class="flex justify-between text-[10px] text-slate-400">
                  <span class="font-bold uppercase" :class="log.sender.includes('GPS') ? 'text-indigo-600' : 'text-slate-500'">
                    {{ log.sender }}
                  </span>
                  <span>{{ log.timestamp }}</span>
                </div>
                <p class="text-slate-700 mt-0.5">{{ log.message }}</p>
              </div>
            </div>

            <!-- Message Input -->
            <form @submit.prevent="sendChatMessage" class="mt-3 flex gap-2 border-t border-slate-100 pt-3">
              <input 
                v-model="chatMessage"
                type="text"
                placeholder="Broadcast operational notification to all team dispatchers..."
                class="flex-1 input-glass text-xs placeholder-slate-400 focus:ring-1 focus:ring-indigo-500"
              />
              <button 
                type="submit"
                class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                Broadcast
              </button>
            </form>
          </div>

          <!-- Connections & Telemetry Stats (1 col) -->
          <div class="md:col-span-1 bg-slate-50 border border-slate-200/60 rounded-xl p-4 flex flex-col justify-between">
            <div class="space-y-3">
              <h3 class="text-xs font-bold text-slate-700 uppercase tracking-wider">WebSockets Telemetry</h3>
              <div class="space-y-2 text-xs font-mono">
                <div class="flex justify-between border-b border-slate-100 pb-1">
                  <span class="text-slate-500">Server Status:</span>
                  <span class="text-emerald-600 font-bold">CONNECTED</span>
                </div>
                <div class="flex justify-between border-b border-slate-100 pb-1">
                  <span class="text-slate-500">Active Channel:</span>
                  <span class="text-indigo-600 font-bold">private-tenant</span>
                </div>
                <div class="flex justify-between border-b border-slate-100 pb-1">
                  <span class="text-slate-500">Logged Events:</span>
                  <span class="text-slate-800 font-semibold">{{ notifications.length }}</span>
                </div>
              </div>
            </div>
            
            <div class="bg-indigo-50/50 border border-indigo-100/80 p-2.5 rounded-lg text-[10px] text-slate-500 font-mono mt-4 leading-normal">
              System uses secure Reverb broadcast loops. Telemetry is confined strictly to authenticated tenant scopes.
            </div>
          </div>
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

const tenantStore = useTenantStore()

const loading = ref(false)
const optimizedRoute = ref([])
const computeTime = ref(0)

const mapContainer = ref(null)
const map = shallowRef(null)
const mapError = ref(false)
const mapMarkers = ref([])
const courierMarker = shallowRef(null)

// Navigation GPS tracking simulation state
const isNavigating = ref(false)
const activeStopIndex = ref(-1)
const courierLocation = ref(null)
let navigationInterval = null

// Chat and Websockets state
const echoInstance = ref(null)
const notifications = ref([])
const chatMessage = ref('')

// Menu & Courier specific states
const activeTab = ref('locations')
const todayMenu = ref('')
const analyzingMenu = ref(false)
const activeMenu = ref(null)
const couriers = ref([])
const selectedCourierId = ref(null)
const assignedSchools = ref({})

const defaultSchools = [
  { id: 101, name: 'SDN Kauman 1', latitude: -7.9835, longitude: 112.6280, demand: 45, time_window_minutes: 25.0 },
  { id: 102, name: 'SDN Klojen', latitude: -7.9780, longitude: 112.6310, demand: 60, time_window_minutes: 40.0 },
  { id: 103, name: 'SMPN 1 Malang', latitude: -7.9730, longitude: 112.6295, demand: 80, time_window_minutes: 15.0 },
  { id: 104, name: 'SDN Oro-Oro Dowo', latitude: -7.9715, longitude: 112.6210, demand: 30, time_window_minutes: 50.0 },
  { id: 105, name: 'SMPN 3 Malang', latitude: -7.9750, longitude: 112.6275, demand: 90, time_window_minutes: 30.0 }
]

const schools = ref([...defaultSchools])

// Watch schools to keep assignedSchools populated
watch(schools, (newSchools) => {
  newSchools.forEach(s => {
    if (assignedSchools.value[s.id] === undefined) {
      assignedSchools.value[s.id] = true
    }
  })
}, { immediate: true, deep: true })

const depot = ref({
  latitude: -7.9818,
  longitude: 112.6265
})

const newSchool = ref({
  name: '',
  latitude: -7.98,
  longitude: 112.62,
  time_window: 30
})

const depotAddressQuery = ref('')
const schoolAddressQuery = ref('')
const geocodingActive = ref(false)

const searchDepotAddress = async () => {
  if (!depotAddressQuery.value) return
  geocodingActive.value = true
  try {
    const res = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: {
        format: 'json',
        q: depotAddressQuery.value,
        limit: 1
      }
    })
    if (res.data && res.data.length > 0) {
      const first = res.data[0]
      depot.value.latitude = parseFloat(first.lat)
      depot.value.longitude = parseFloat(first.lon)
      onLocationChange()
    } else {
      alert('Address not found. Please try a more specific address.')
    }
  } catch (err) {
    console.error(err)
    alert('Geocoding failed. Please check your internet connection.')
  } finally {
    geocodingActive.value = false
  }
}

const searchSchoolAddress = async () => {
  if (!schoolAddressQuery.value) return
  geocodingActive.value = true
  try {
    const res = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: {
        format: 'json',
        q: schoolAddressQuery.value,
        limit: 1
      }
    })
    if (res.data && res.data.length > 0) {
      const first = res.data[0]
      newSchool.value.latitude = parseFloat(first.lat)
      newSchool.value.longitude = parseFloat(first.lon)
      if (!newSchool.value.name) {
        newSchool.value.name = first.display_name.split(',')[0]
      }
    } else {
      alert('Address not found. Please try a more specific address.')
    }
  } catch (err) {
    console.error(err)
    alert('Geocoding failed. Please check your internet connection.')
  } finally {
    geocodingActive.value = false
  }
}

const addDefaultSchools = () => {
  schools.value = [...defaultSchools]
  optimizedRoute.value = []
  computeTime.value = 0
  updateMapMarkers()
  clearMapRoute()
  fitMapBounds()
}

const addSchool = () => {
  if (!newSchool.value.name) return
  schools.value.push({
    id: Date.now() % 10000,
    name: newSchool.value.name,
    latitude: parseFloat(newSchool.value.latitude),
    longitude: parseFloat(newSchool.value.longitude),
    demand: 50,
    time_window_minutes: parseFloat(newSchool.value.time_window)
  })
  newSchool.value = { name: '', latitude: -7.98, longitude: 112.62, time_window: 30 }
  optimizedRoute.value = []
  updateMapMarkers()
  clearMapRoute()
  fitMapBounds()
}

const removeSchool = (index) => {
  schools.value.splice(index, 1)
  optimizedRoute.value = []
  updateMapMarkers()
  clearMapRoute()
  fitMapBounds()
}

// MapLibre Methods
const initMap = () => {
  mapError.value = false

  const loadTimeout = setTimeout(() => {
    if (!map.value || !map.value.loaded()) {
      console.warn("Tile server unreachable, falling back to SVG projection.")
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
      zoom: 13,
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
      console.error("MapLibre load error:", err)
      clearTimeout(loadTimeout)
      mapError.value = true
    })
  } catch (err) {
    console.error("MapLibre init exception:", err)
    clearTimeout(loadTimeout)
    mapError.value = true
  }
}

const retryMap = () => {
  initMap()
}

const onLocationChange = () => {
  if (map.value && !mapError.value) {
    map.value.setCenter([depot.value.longitude, depot.value.latitude])
    updateMapMarkers()
  }
}

const updateMapMarkers = () => {
  if (!map.value || mapError.value) return

  // Clear existing markers
  mapMarkers.value.forEach(m => m.remove())
  mapMarkers.value = []

  // Add depot marker
  const depotEl = document.createElement('div')
  depotEl.className = 'w-5 h-5 rounded-full bg-indigo-500 border-2 border-white flex items-center justify-center shadow-lg relative'
  const glowEl = document.createElement('div')
  glowEl.className = 'absolute -inset-2 rounded-full border border-indigo-500 animate-ping opacity-30'
  depotEl.appendChild(glowEl)

  const depotMarker = new maplibregl.Marker({ element: depotEl })
    .setLngLat([depot.value.longitude, depot.value.latitude])
    .setPopup(new maplibregl.Popup({ offset: 15 }).setHTML('<h3 class="text-xs font-bold text-slate-800">Central Kitchen Depot</h3>'))
    .addTo(map.value)
  
  mapMarkers.value.push(depotMarker)

  // Add school markers
  schools.value.forEach(s => {
    const sEl = document.createElement('div')
    const markerColor = s.time_window_minutes <= 25 ? 'bg-rose-500' : (s.time_window_minutes <= 45 ? 'bg-amber-500' : 'bg-emerald-500')
    sEl.className = `w-4 h-4 rounded-full ${markerColor} border-2 border-white shadow-md cursor-pointer`

    const schoolMarker = new maplibregl.Marker({ element: sEl })
      .setLngLat([s.longitude, s.latitude])
      .setPopup(new maplibregl.Popup({ offset: 15 }).setHTML(`<h3 class="text-xs font-bold text-slate-800">${s.name}</h3><p class="text-[10px] text-slate-500">Urgency: ${s.time_window_minutes}m</p>`))
      .addTo(map.value)

    mapMarkers.value.push(schoolMarker)
  })
}

const clearMapRoute = () => {
  if (!map.value || mapError.value) return
  if (map.value.getLayer('route-line-glow')) map.value.removeLayer('route-line-glow')
  if (map.value.getLayer('route-line')) map.value.removeLayer('route-line')
  if (map.value.getSource('route')) map.value.removeSource('route')
}

const drawOptimizedRouteOnMap = async () => {
  if (!map.value || mapError.value || !optimizedRoute.value.length) return

  clearMapRoute()

  const coords = [[depot.value.longitude, depot.value.latitude]]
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

  // Read current theme dynamic branding configuration
  const themePrimary = tenantStore.brandingConfig?.primary_color 
    ? `rgb(${tenantStore.brandingConfig.primary_color})` 
    : 'rgb(99, 102, 241)'
  const themeSecondary = tenantStore.brandingConfig?.secondary_color 
    ? `rgb(${tenantStore.brandingConfig.secondary_color})` 
    : 'rgb(236, 72, 153)'

  map.value.addSource('route', {
    type: 'geojson',
    data: {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: finalCoords
      }
    }
  })

  // Outer thick glow layer
  map.value.addLayer({
    id: 'route-line-glow',
    type: 'line',
    source: 'route',
    layout: {
      'line-join': 'round',
      'line-cap': 'round'
    },
    paint: {
      'line-color': themeSecondary,
      'line-width': 8,
      'line-opacity': 0.35,
      'line-blur': 4
    }
  })

  // Inner sharp active path layer
  map.value.addLayer({
    id: 'route-line',
    type: 'line',
    source: 'route',
    layout: {
      'line-join': 'round',
      'line-cap': 'round'
    },
    paint: {
      'line-color': themePrimary,
      'line-width': 3.5,
      'line-opacity': 0.9
    }
  })
}

const fitMapBounds = () => {
  if (!map.value || mapError.value || !schools.value.length) return
  const bounds = new maplibregl.LngLatBounds()
  bounds.extend([depot.value.longitude, depot.value.latitude])
  schools.value.forEach(s => bounds.extend([s.longitude, s.latitude]))
  map.value.fitBounds(bounds, { padding: 40, maxZoom: 14 })
}

// Simulated Courier Marker updating
const updateCourierMapMarker = (lat, lng, bearing) => {
  if (!map.value || mapError.value) return

  if (!courierMarker.value) {
    const el = document.createElement('div')
    el.className = 'w-7 h-7 flex items-center justify-center bg-rose-500 rounded-full border-2 border-white shadow-xl relative'
    el.innerHTML = `
      <div class="absolute -inset-1.5 rounded-full border border-rose-500 animate-ping opacity-30"></div>
      <svg class="w-4 h-4 text-white transition-transform duration-75" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
        <path d="M12 2L2 22l10-6 10 6L12 2z"/>
      </svg>
    `
    courierMarker.value = new maplibregl.Marker({ element: el })
      .setLngLat([lng, lat])
      .addTo(map.value)
  } else {
    courierMarker.value.setLngLat([lng, lat])
    const svgEl = courierMarker.value.getElement().querySelector('svg')
    if (svgEl) {
      // Rotate the arrow icon to match current bearing
      svgEl.style.transform = `rotate(${bearing}deg)`
    }
  }
}

// Navigation Simulator Logic
const startNavigation = () => {
  if (isNavigating.value || !optimizedRoute.value.length) return
  isNavigating.value = true
  activeStopIndex.value = 0

  const routePoints = [{ latitude: depot.value.latitude, longitude: depot.value.longitude, name: 'Central Kitchen Depot' }]
  optimizedRoute.value.forEach(step => {
    const matchedSchool = schools.value.find(s => s.id === step.school_id)
    if (matchedSchool) {
      routePoints.push({
        latitude: matchedSchool.latitude,
        longitude: matchedSchool.longitude,
        name: matchedSchool.name
      })
    }
  })
  routePoints.push({ latitude: depot.value.latitude, longitude: depot.value.longitude, name: 'Central Kitchen Depot (Return)' })

  let currentSegment = 0
  let currentFrame = 0
  const framesPerSegment = 30 // Smooth animation ticks

  broadcastSystemMessage(`Courier vehicle has departed from Central Kitchen Depot. Starting optimized sequence run.`)

  navigationInterval = setInterval(() => {
    if (currentSegment >= routePoints.length - 1) {
      clearInterval(navigationInterval)
      isNavigating.value = false
      activeStopIndex.value = -1
      courierLocation.value = null
      if (courierMarker.value) {
        courierMarker.value.remove()
        courierMarker.value = null
      }
      broadcastSystemMessage(`Courier vehicle returned to Central Kitchen Depot. Delivery run completed.`)
      return
    }

    const startNode = routePoints[currentSegment]
    const endNode = routePoints[currentSegment + 1]

    const ratio = currentFrame / framesPerSegment
    const lat = startNode.latitude + (endNode.latitude - startNode.latitude) * ratio
    const lng = startNode.longitude + (endNode.longitude - startNode.longitude) * ratio
    const bearing = getBearing(startNode.latitude, startNode.longitude, endNode.latitude, endNode.longitude)

    courierLocation.value = {
      latitude: lat,
      longitude: lng,
      bearing: bearing,
      targetName: endNode.name
    }

    updateCourierMapMarker(lat, lng, bearing)

    if (map.value && !mapError.value) {
      map.value.setCenter([lng, lat])
    }

    currentFrame++

    if (currentFrame > framesPerSegment) {
      currentSegment++
      currentFrame = 0
      activeStopIndex.value = currentSegment

      const reachedNode = routePoints[currentSegment]
      if (reachedNode.name.includes('Return')) {
        broadcastSystemMessage(`Courier vehicle heading back to Central Kitchen Depot.`)
      } else {
        broadcastSystemMessage(`Courier vehicle arrived at ${reachedNode.name}. Delivering meals.`)
      }
    }
  }, 120)
}

const cancelNavigation = () => {
  if (navigationInterval) {
    clearInterval(navigationInterval)
  }
  isNavigating.value = false
  activeStopIndex.value = -1
  courierLocation.value = null
  if (courierMarker.value) {
    courierMarker.value.remove()
    courierMarker.value = null
  }
  broadcastSystemMessage(`Courier delivery run aborted by dispatcher.`)
}

// Calculate bearing (angle of movement)
const getBearing = (startLat, startLng, endLat, endLng) => {
  const dLng = (endLng - startLng) * Math.PI / 180
  const lat1 = startLat * Math.PI / 180
  const lat2 = endLat * Math.PI / 180
  const y = Math.sin(dLng) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)
  let brng = Math.atan2(y, x) * 180 / Math.PI
  return (brng + 360) % 360
}

// WebSockets messages
const broadcastSystemMessage = async (messageText) => {
  // Push locally instantly
  notifications.value.unshift({
    id: Date.now() + Math.random(),
    message: messageText,
    sender: 'Telemetry System',
    timestamp: new Date().toLocaleTimeString()
  })

  try {
    const laravelUrl = tenantStore.laravelUrl
    await axios.post(`${laravelUrl}/api/chat/broadcast`, {
      message: messageText,
      sender: 'Courier GPS Bot'
    }, {
      headers: {
        'X-API-Key': tenantStore.apiKey
      }
    })
  } catch (err) {
    console.error("Broadcasting telemetry failed:", err)
  }
}

const sendChatMessage = async () => {
  if (!chatMessage.value) return
  const msg = chatMessage.value
  chatMessage.value = ''
  
  try {
    const laravelUrl = tenantStore.laravelUrl
    await axios.post(`${laravelUrl}/api/chat/broadcast`, {
      message: msg,
      sender: 'Dispatcher (' + (tenantStore.brandingConfig?.title || 'Tenant') + ')'
    }, {
      headers: {
        'X-API-Key': tenantStore.apiKey
      }
    })
  } catch (err) {
    console.error("Sending broadcast failed:", err)
  }
}

// Compute path coordinates for the SVG Fallback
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
  
  for (let step of optimizedRoute.value) {
    const matchedSchool = schools.value.find(s => s.id === step.school_id)
    if (matchedSchool) {
      points.push(`L ${getX(matchedSchool.longitude)} ${getY(matchedSchool.latitude)}`)
    }
  }
  return points.join(' ')
})

const totalStops = computed(() => optimizedRoute.value.length)

const fetchCouriers = async () => {
  try {
    const laravelUrl = tenantStore.laravelUrl
    const res = await axios.get(`${laravelUrl}/api/couriers`, {
      headers: {
        'X-API-Key': tenantStore.apiKey
      }
    })
    couriers.value = res.data
  } catch (err) {
    console.error("Failed to fetch couriers:", err)
  }
}

const fetchActiveMenu = async () => {
  try {
    const laravelUrl = tenantStore.laravelUrl
    const res = await axios.get(`${laravelUrl}/api/menu/active`, {
      headers: {
        'X-API-Key': tenantStore.apiKey
      }
    })
    if (res.data && res.data.success && res.data.menu) {
      activeMenu.value = res.data.menu
      todayMenu.value = res.data.menu.suggested_menu
    }
  } catch (err) {
    console.log("No active menu found or failed to fetch active menu:", err.message)
  }
}

const analyzeMenuShelfLife = async () => {
  if (!todayMenu.value.trim()) return
  analyzingMenu.value = true
  try {
    // Call Go API Gateway calculate-epsilon which proxies to FastAPI
    const res = await axios.post(`${tenantStore.apiUrl}/api/decision/calculate-epsilon`, {
      menu_name: todayMenu.value
    }, {
      headers: {
        'X-API-Key': tenantStore.apiKey
      }
    })
    
    // Save active menu to Laravel tenant DB
    const laravelUrl = tenantStore.laravelUrl
    const saveRes = await axios.post(`${laravelUrl}/api/menu/active`, {
      suggested_menu: todayMenu.value,
      category: res.data.category,
      epsilon_score: res.data.epsilon_score,
      reasoning: res.data.reasoning
    }, {
      headers: {
        'X-API-Key': tenantStore.apiKey
      }
    })
    
    if (saveRes.data && saveRes.data.success) {
      activeMenu.value = saveRes.data.menu
    }
  } catch (err) {
    console.error("Failed to analyze menu shelf life:", err)
    alert(err.response?.data?.error || 'Failed to analyze menu.')
  } finally {
    analyzingMenu.value = false
  }
}

const selectAllSchools = () => {
  schools.value.forEach(s => {
    assignedSchools.value[s.id] = true
  })
}

const optimizeRoute = async () => {
  loading.value = true
  try {
    // Filter schools if a courier is selected
    let schoolsToOptimize = schools.value
    if (selectedCourierId.value) {
      schoolsToOptimize = schools.value.filter(s => assignedSchools.value[s.id])
    }

    if (schoolsToOptimize.length === 0) {
      alert('No schools assigned to this courier or checklist is empty.')
      loading.value = false
      return
    }

    // Adjust time window dynamically based on active menu epsilon score
    const adjustedSchools = schoolsToOptimize.map(s => {
      let tw = s.time_window_minutes
      if (activeMenu.value) {
        tw = Math.max(1, Math.round(s.time_window_minutes * (1.0 - activeMenu.value.epsilon_score)))
      }
      return {
        ...s,
        time_window_minutes: tw
      }
    })

    const res = await axios.post(`${tenantStore.apiUrl}/api/routing/optimize`, {
      depot_lat: depot.value.latitude,
      depot_lng: depot.value.longitude,
      schools: adjustedSchools,
      courier_id: selectedCourierId.value
    }, {
      headers: {
        'X-API-Key': tenantStore.apiKey
      }
    })
    
    optimizedRoute.value = res.data.route
    computeTime.value = res.data.inference_time_ms
    
    drawOptimizedRouteOnMap()
    fitMapBounds()

    // Save optimized route run to central database
    try {
      const laravelUrl = tenantStore.laravelUrl
      await axios.post(`${laravelUrl}/api/routing/log`, {
        waypoints: {
          depot: depot.value,
          schools: adjustedSchools
        },
        optimized_route: res.data.route,
        courier_id: selectedCourierId.value
      }, {
        headers: {
          'X-API-Key': tenantStore.apiKey
        }
      })
    } catch (dbErr) {
      console.error("Failed to log route to database:", dbErr)
    }

  } catch (err) {
    console.error(err)
    alert(err.response?.data?.error || 'Failed to calculate optimized route.')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  initMap()
  fetchActiveMenu()
  fetchCouriers()
})

// Establish Connection to Reverb WebSockets once Tenant Config resolves
watch(() => tenantStore.tenantId, (newId) => {
  if (newId && tenantStore.apiKey && !echoInstance.value) {
    try {
      const echo = initEcho(tenantStore.apiKey, newId, tenantStore.laravelUrl)
      echoInstance.value = echo

      echo.private(`tenant.${newId}`)
        .listen('.realtime.notification', (e) => {
          // Verify if message is already added to prevent duplicates
          const alreadyExists = notifications.value.some(n => n.message === e.message && n.timestamp === new Date(e.data.timestamp).toLocaleTimeString())
          if (!alreadyExists) {
            notifications.value.unshift({
              id: Date.now() + Math.random(),
              message: e.message,
              sender: e.data.sender || 'System Notification',
              timestamp: new Date(e.data.timestamp || Date.now()).toLocaleTimeString()
            })
            if (notifications.value.length > 50) {
              notifications.value.pop()
            }
          }
        })
    } catch (e) {
      console.error("Websocket initialization skipped:", e)
    }
  }
}, { immediate: true })

onUnmounted(() => {
  if (navigationInterval) {
    clearInterval(navigationInterval)
  }
  if (map.value) {
    map.value.remove()
  }
  if (echoInstance.value) {
    try {
      echoInstance.value.disconnect()
    } catch (e) {
      console.warn("Echo shutdown issue:", e)
    }
  }
})
</script>

<style scoped>
.route-path {
  stroke-dasharray: 1000;
  stroke-dashoffset: 1000;
  animation: draw 3s linear forwards;
}

@keyframes draw {
  to {
    stroke-dashoffset: 0;
  }
}

.scrollbar-thin::-webkit-scrollbar {
  width: 4px;
}
.scrollbar-thin::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.02);
}
.scrollbar-thin::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 2px;
}
</style>
