import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, Animated, Easing, Dimensions, PanResponder, ScrollView, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { useAuth } from '../../src/context/AuthContext';
import { useRouter } from 'expo-router';


const { height: SCREEN_H } = Dimensions.get('window');
const SHEET_PEEK = 170;
const SHEET_HALF = SCREEN_H * 0.48;
const SHEET_FULL = SCREEN_H * 0.86;

type StopStatus = 'waiting_pickup' | 'picked_up' | 'delivered' | 'pending';

interface DeliveryStop {
  sequence: number;
  school_id: number;
  school_name: string;
  estimated_minutes: number;
  distance_km?: number;
  spoilage_risk?: string;
  food_type?: string;
  status: StopStatus;
  lat: number;
  lng: number;
}

interface LatLng { latitude: number; longitude: number; }

const RISK: Record<string, { color: string; bg: string; label: string }> = {
  critical: { color: '#EF4444', bg: '#FEF2F2', label: 'CRITICAL' },
  high: { color: '#F59E0B', bg: '#FFFBEB', label: 'HIGH' },
  medium: { color: '#0077B6', bg: '#F0F9FF', label: 'MEDIUM' },
  low: { color: '#10B981', bg: '#F0FDF4', label: 'LOW' },
};

const DEPOT: LatLng = { latitude: -7.9556, longitude: 112.6133 };

// ─── Decode Google encoded polyline ──────────────────────────────────────────
function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
    let b, shift = 0, result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0; result = 0;
    do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}

// ─── Fetch road route via backend proxy → local OSRM (East Java) ─────────────
async function fetchRoadRoute(
  origin: LatLng,
  destination: LatLng,
  apiUrl: string,
  apiKey: string,
): Promise<LatLng[]> {
  try {
    const res = await fetch(`${apiUrl}/api/routing/geometry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
      body: JSON.stringify({
        points: [
          { lat: origin.latitude, lng: origin.longitude },
          { lat: destination.latitude, lng: destination.longitude },
        ],
      }),
    });
    const data = await res.json();
    if (data.data?.geometry) {
      return decodePolyline(data.data.geometry);
    }
  } catch (_) { }
  return [origin, destination];
}

// ─── Navigation Arrow Marker (like GTA / Waze) ───────────────────────────────
function CourierArrow({ heading }: { heading: number }) {
  return (
    <View style={{
      width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
      transform: [{ rotate: `${heading}deg` }]
    }}>
      {/* Outer glow ring */}
      <View style={{
        position: 'absolute', width: 44, height: 44, borderRadius: 22,
        backgroundColor: 'rgba(0,119,182,0.2)'
      }} />
      {/* Arrow body */}
      <View style={{ alignItems: 'center' }}>
        <View style={{
          width: 0, height: 0,
          borderLeftWidth: 9, borderRightWidth: 9, borderBottomWidth: 20,
          borderLeftColor: 'transparent', borderRightColor: 'transparent',
          borderBottomColor: '#0077B6'
        }} />
        <View style={{
          width: 12, height: 10, backgroundColor: '#005A8E',
          borderBottomLeftRadius: 4, borderBottomRightRadius: 4, marginTop: -2
        }} />
      </View>
    </View>
  );
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
export default function CourierScreen() {
  const { apiKey, apiUrl, role, user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    Alert.alert('Logout', 'Apakah Anda yakin ingin keluar?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: async () => {
          await logout();
          router.replace('/login');
        }
      }
    ]);
  };

  const insets = useSafeAreaInsets();

  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [heading, setHeading] = useState(0);
  const [tracking, setTracking] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [phase, setPhase] = useState<'pickup' | 'deliver'>('pickup');
  const [routeCoords, setRouteCoords] = useState<LatLng[]>([]);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [loading, setLoading] = useState(false);

  const [stops, setStops] = useState<DeliveryStop[]>([
    { sequence: 1, school_id: 1, school_name: 'SDN 01 Malang', estimated_minutes: 12, distance_km: 2.3, spoilage_risk: 'high', food_type: 'Nasi Santan', status: 'waiting_pickup', lat: -7.9650, lng: 112.6200 },
    { sequence: 2, school_id: 2, school_name: 'SDN 02 Malang', estimated_minutes: 28, distance_km: 4.1, spoilage_risk: 'critical', food_type: 'Opor Ayam', status: 'pending', lat: -7.9420, lng: 112.6050 },
    { sequence: 3, school_id: 3, school_name: 'MIN Malang', estimated_minutes: 45, distance_km: 5.8, spoilage_risk: 'medium', food_type: 'Nasi Kering', status: 'pending', lat: -7.9780, lng: 112.6340 },
    { sequence: 4, school_id: 4, school_name: 'SDN 04 Singosari', estimated_minutes: 62, distance_km: 8.2, spoilage_risk: 'low', food_type: 'Roti Kering', status: 'pending', lat: -7.9110, lng: 112.6750 },
  ]);

  const fetchAssignedRoute = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/api/routing/log/latest?courier_id=${user.id}`, {
        headers: { 'X-API-Key': apiKey },
      });
      if (!res.ok) throw new Error('No assigned route found');
      const data = await res.json();
      if (data.success && data.route?.route_data) {
        const parsed = JSON.parse(data.route.route_data);
        const mappedStops: DeliveryStop[] = parsed.map((step: any) => ({
          sequence: step.sequence,
          school_id: step.school_id,
          school_name: step.school_name,
          estimated_minutes: step.estimated_minutes,
          distance_km: step.distance_km,
          spoilage_risk: step.spoilage_risk || 'low',
          food_type: step.food_type || step.assigned_menu || 'Makanan Sehat',
          status: step.sequence === 1 ? 'waiting_pickup' : 'pending',
          lat: step.latitude || -7.9650,
          lng: step.longitude || 112.6200,
        }));
        setStops(mappedStops);
        setCurrentIdx(0);
        setPhase('pickup');
      }
    } catch (e) {
      console.log('Error fetching assigned route:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignedRoute();
  }, [user]);

  // ── Bottom Sheet state ──────────────────────────────────────────────────────
  const sheetY = useRef(new Animated.Value(SCREEN_H - SHEET_PEEK)).current;
  const lastY = useRef(SCREEN_H - SHEET_PEEK);
  const [sheetSnap, setSheetSnap] = useState<'peek' | 'half' | 'full'>('peek');

  const snapSheet = (target: 'peek' | 'half' | 'full') => {
    const toValue = target === 'peek' ? SCREEN_H - SHEET_PEEK
      : target === 'half' ? SCREEN_H - SHEET_HALF
        : SCREEN_H - SHEET_FULL;
    setSheetSnap(target);
    lastY.current = toValue;
    Animated.spring(sheetY, { toValue, useNativeDriver: true, bounciness: 5 }).start();
  };

  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: (_, g) => {
      const newY = Math.max(SCREEN_H - SHEET_FULL, Math.min(SCREEN_H - SHEET_PEEK, lastY.current + g.dy));
      sheetY.setValue(newY);
    },
    onPanResponderRelease: (_, g) => {
      const pos = lastY.current + g.dy;
      const vel = g.vy;
      if (vel < -0.5 || pos < SCREEN_H - SHEET_HALF - 40) snapSheet(pos < SCREEN_H - SHEET_HALF ? 'full' : 'half');
      else if (vel > 0.5 || pos > SCREEN_H - SHEET_PEEK + 40) snapSheet(pos > SCREEN_H - SHEET_PEEK ? 'peek' : 'half');
      else {
        const dp = Math.abs(pos - (SCREEN_H - SHEET_PEEK));
        const dh = Math.abs(pos - (SCREEN_H - SHEET_HALF));
        const df = Math.abs(pos - (SCREEN_H - SHEET_FULL));
        const m = Math.min(dp, dh, df);
        snapSheet(m === df ? 'full' : m === dh ? 'half' : 'peek');
      }
    },
  })).current;

  // ── Map ─────────────────────────────────────────────────────────────────────
  const mapRef = useRef<MapView>(null);
  const [mapReady, setMapReady] = useState(false);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const locationWatcher = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.7, duration: 900, useNativeDriver: true, easing: Easing.out(Easing.ease) }),
      Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
    ])).start();
    return () => { locationWatcher.current?.remove(); };
  }, []);

  const currentStop = stops[currentIdx];

  // Reload road route when stop changes, map is ready, or delivery phase changes
  useEffect(() => {
    if (!currentStop || !mapReady) return;
    const origin = location
      ? { latitude: location.coords.latitude, longitude: location.coords.longitude }
      : DEPOT;
    const dest = phase === 'pickup'
      ? DEPOT
      : { latitude: currentStop.lat, longitude: currentStop.lng };
    setLoadingRoute(true);
    fetchRoadRoute(origin, dest, apiUrl, apiKey).then(coords => {
      setRouteCoords(coords);
      setLoadingRoute(false);
      if (mapRef.current && coords.length > 1) {
        mapRef.current.fitToCoordinates(coords, {
          edgePadding: { top: 130, right: 50, bottom: SHEET_PEEK + 40, left: 50 },
          animated: true,
        });
      }
    });
  }, [currentIdx, mapReady, phase]);

  // Camera follows courier when tracking is active
  useEffect(() => {
    if (!location || !tracking || !mapReady || !mapRef.current) return;
    mapRef.current.animateCamera({
      center: { latitude: location.coords.latitude, longitude: location.coords.longitude },
      heading,
      pitch: 50,
      zoom: 17,
    }, { duration: 600 });
  }, [location]);

  // ── GPS tracking ────────────────────────────────────────────────────────────
  const startTracking = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission Denied', 'Butuh akses lokasi untuk GPS tracking.'); return; }
    setTracking(true);
    const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.BestForNavigation });
    setLocation(cur);
    setHeading(cur.coords.heading ?? 0);
    locationWatcher.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 5, timeInterval: 2000 },
      (loc) => { setLocation(loc); setHeading(loc.coords.heading ?? 0); }
    );
  };

  const stopTracking = () => { locationWatcher.current?.remove(); setTracking(false); };

  // ── Confirm actions ─────────────────────────────────────────────────────────
  const confirmPickup = () => {
    Alert.alert('Konfirmasi Ambil', `Sudah ambil "${currentStop.school_name}" (${currentStop.food_type})?`, [
      { text: 'Belum', style: 'cancel' },
      {
        text: 'Sudah Diambil ✓', onPress: () => {
          setStops(p => p.map((s, i) => i === currentIdx ? { ...s, status: 'picked_up' } : s));
          setPhase('deliver');
          snapSheet('peek');
        }
      },
    ]);
  };

  const confirmDelivery = () => {
    Alert.alert('Konfirmasi Pengiriman', `Tandai "${currentStop.school_name}" sebagai terkirim?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Terkirim ✓', onPress: () => {
          setStops(p => p.map((s, i) => {
            if (i === currentIdx) return { ...s, status: 'delivered' };
            if (i === currentIdx + 1) return { ...s, status: 'waiting_pickup' };
            return s;
          }));
          if (currentIdx < stops.length - 1) { setCurrentIdx(currentIdx + 1); setPhase('pickup'); }
          snapSheet('peek');
        }
      },
    ]);
  };

  const deliveredCount = stops.filter(s => s.status === 'delivered').length;
  const risk = RISK[currentStop?.spoilage_risk || 'low'];
  const isAllDone = deliveredCount === stops.length;

  // ─── RENDER ─────────────────────────────────────────────────────────────────
  return (
    <View style={s.root}>

      {/* FULL SCREEN MAP */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        onMapReady={() => setMapReady(true)}
        showsUserLocation={false}
        showsCompass={false}
        showsMyLocationButton={false}
        showsTraffic={tracking}
        mapType="standard"
        initialRegion={{ latitude: -7.9556, longitude: 112.6133, latitudeDelta: 0.10, longitudeDelta: 0.10 }}
      >
        {/* Route — shadow + main line */}
        {routeCoords.length > 1 && (
          <>
            <Polyline coordinates={routeCoords} strokeColor="rgba(0,0,0,0.18)" strokeWidth={9} />
            <Polyline coordinates={routeCoords} strokeColor="#0077B6" strokeWidth={6} />
            <Polyline coordinates={routeCoords} strokeColor="rgba(255,255,255,0.35)" strokeWidth={2} lineDashPattern={[1, 8]} />
          </>
        )}

        {/* Stop markers */}
        {stops.map((stop, idx) => {
          const isDone = stop.status === 'delivered';
          const isActive = idx === currentIdx && !isDone;
          return (
            <Marker key={stop.sequence}
              coordinate={{ latitude: stop.lat, longitude: stop.lng }}
              title={stop.school_name} description={stop.food_type}
              anchor={{ x: 0.5, y: 0.5 }}>
              <View style={[s.marker, isActive && s.markerActive, isDone && s.markerDone]}>
                {isDone
                  ? <Ionicons name="checkmark" size={12} color="#fff" />
                  : <Text style={s.markerNum}>{stop.sequence}</Text>
                }
              </View>
            </Marker>
          );
        })}

        {/* Courier arrow */}
        {location && (
          <Marker coordinate={{ latitude: location.coords.latitude, longitude: location.coords.longitude }}
            anchor={{ x: 0.5, y: 0.5 }} flat>
            <CourierArrow heading={heading} />
          </Marker>
        )}
      </MapView>

      {/* TOP HUD */}
      {role !== 'courier' ? (
        <View style={[s.roBannerContainer, { position: 'absolute', left: 12, right: 12, top: insets.top + 10, zIndex: 9999 }]}>
          <View style={[s.roBanner, { flex: 1, marginBottom: 0 }]}>
            <Ionicons name="eye" size={16} color="#B45309" />
            <Text style={s.roBannerText}>Mode Read-Only (Akses Khusus Kurir)</Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={s.logoutHudBtn}>
            <Ionicons name="log-out-outline" size={22} color="#ef4444" />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[s.topHud, { top: insets.top + 10 }]}>
          <View style={s.hudCard}>
            <View style={[s.hudIcon, { backgroundColor: phase === 'pickup' ? '#F59E0B' : '#0077B6' }]}>
              <Ionicons name={phase === 'pickup' ? 'cube-outline' : 'navigate'} size={16} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.hudLabel}>{phase === 'pickup' ? 'AMBIL PESANAN DI' : 'ANTAR KE'}</Text>
              <Text style={s.hudDest} numberOfLines={1}>
                {isAllDone 
                  ? '🎉 Semua Selesai!' 
                  : (phase === 'pickup' ? 'Depot (Kitchen Pusat)' : currentStop?.school_name ?? '—')}
              </Text>
              {!isAllDone && currentStop && (
                <Text style={s.hudMeta}>
                  {phase === 'pickup'
                    ? 'Menuju ke dapur pusat untuk mengambil makanan'
                    : `${currentStop.distance_km}km · ${currentStop.estimated_minutes} min`
                  }
                  {loadingRoute ? ' · memuat rute...' : ''}
                </Text>
              )}
            </View>
            {/* Risk pill in HUD */}
            {!isAllDone && (
              <View style={[s.hudRisk, { backgroundColor: risk.bg }]}>
                <View style={[s.hudRiskDot, { backgroundColor: risk.color }]} />
                <Text style={[s.hudRiskText, { color: risk.color }]}>{risk.label}</Text>
              </View>
            )}
          </View>

          {/* GPS Button */}
          <TouchableOpacity
            onPress={tracking ? stopTracking : startTracking}
            style={[s.hudBtn, tracking && { backgroundColor: '#0077B6', borderColor: '#005A8E' }]}
          >
            {tracking
              ? <Animated.View style={[s.livePulse, { transform: [{ scale: pulseAnim }] }]} />
              : <Ionicons name="locate-outline" size={22} color="#0077B6" />
            }
          </TouchableOpacity>

          {/* Logout Button */}
          <TouchableOpacity onPress={handleLogout} style={s.logoutHudBtn}>
            <Ionicons name="log-out-outline" size={22} color="#ef4444" />
          </TouchableOpacity>
        </View>
      )}

      {/* PROGRESS STRIP */}
      <View style={[s.progressStrip, { top: insets.top + (role === 'courier' ? 86 : 64) }]}>
        <View style={s.progressBar}>
          <View style={[s.progressFill, { width: `${(deliveredCount / stops.length) * 100}%` as any }]} />
        </View>
        <Text style={s.progressText}>{deliveredCount}/{stops.length}</Text>
      </View>

      {/* BOTTOM SHEET */}
      <Animated.View style={[s.sheet, { transform: [{ translateY: sheetY }] }]}>

        {/* Drag handle */}
        <View {...panResponder.panHandlers} style={s.handleWrap}>
          <View style={s.handle} />
        </View>

        {/* Peek: current stop + CTA */}
        {isAllDone ? (
          <View style={[s.peekWrap, { alignItems: 'center', paddingVertical: 18 }]}>
            <Ionicons name="trophy" size={34} color="#10B981" />
            <Text style={{ color: '#10B981', fontSize: 17, fontWeight: '800', marginTop: 6 }}>Semua Stop Selesai!</Text>
            <Text style={{ color: '#64748B', fontSize: 12, marginTop: 4 }}>Kembali ke depot dengan aman.</Text>
          </View>
        ) : currentStop ? (
          <View style={s.peekWrap}>
            <View style={s.peekRow}>
              <View style={[s.seqBadge, { backgroundColor: risk.bg, borderColor: risk.color }]}>
                <Text style={[s.seqText, { color: risk.color }]}>#{currentStop.sequence}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.peekName}>{currentStop.school_name}</Text>
                <Text style={s.peekMeta}>{currentStop.food_type} · {currentStop.distance_km}km · {currentStop.estimated_minutes} min</Text>
              </View>
              <TouchableOpacity onPress={() => snapSheet(sheetSnap === 'peek' ? 'half' : 'peek')} style={s.expandBtn}>
                <Ionicons name={sheetSnap === 'peek' ? 'chevron-up' : 'chevron-down'} size={16} color="#64748B" />
              </TouchableOpacity>
            </View>

            {role === 'courier' && (
              phase === 'pickup' ? (
                <TouchableOpacity onPress={confirmPickup} style={[s.ctaBtn, { backgroundColor: '#F59E0B' }]}>
                  <Ionicons name="cube" size={17} color="#fff" />
                  <Text style={s.ctaText}>Konfirmasi Ambil Pesanan</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity onPress={confirmDelivery} style={s.ctaBtn}>
                  <Ionicons name="checkmark-circle" size={17} color="#fff" />
                  <Text style={s.ctaText}>Konfirmasi Terkirim</Text>
                </TouchableOpacity>
              )
            )}
          </View>
        ) : null}

        {/* Expanded: all stops list */}
        <ScrollView
          style={{ flex: 1, paddingHorizontal: 16 }}
          showsVerticalScrollIndicator={false}
          scrollEnabled={sheetSnap !== 'peek'}
          nestedScrollEnabled
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, marginTop: 4 }}>
            <Text style={[s.listTitle, { marginBottom: 0, marginTop: 0 }]}>SEMUA DELIVERY STOP</Text>
            {role === 'courier' && (
              <TouchableOpacity onPress={fetchAssignedRoute} disabled={loading} style={{ padding: 4 }}>
                {loading ? (
                  <ActivityIndicator size="small" color="#0077B6" />
                ) : (
                  <Ionicons name="refresh" size={14} color="#0077B6" />
                )}
              </TouchableOpacity>
            )}
          </View>
          {stops.map((stop, idx) => {
            const isDone = stop.status === 'delivered';
            const isActive = idx === currentIdx && !isDone;
            const r = RISK[stop.spoilage_risk || 'low'];
            return (
              <View key={stop.sequence} style={{ flexDirection: 'row', gap: 10, marginBottom: 2 }}>
                {/* Left timeline */}
                <View style={{ alignItems: 'center', width: 30 }}>
                  <View style={[s.listDot, {
                    backgroundColor: isDone ? '#10B981' : isActive ? r.color : '#CBD5E1',
                  }]}>
                    {isDone
                      ? <Ionicons name="checkmark" size={11} color="#fff" />
                      : <Text style={s.listNum}>{stop.sequence}</Text>
                    }
                  </View>
                  {idx < stops.length - 1 && (
                    <View style={[s.listLine, { backgroundColor: isDone ? '#10B981' : '#E2E8F0' }]} />
                  )}
                </View>
                {/* Content */}
                <View style={[s.listContent, isActive && s.listContentActive]}>
                  <Text style={[s.listName, isDone && { color: '#94A3B8' }]}>{stop.school_name}</Text>
                  <Text style={s.listMeta}>{stop.food_type} · {stop.distance_km}km · {stop.estimated_minutes} min</Text>
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 5 }}>
                    <View style={[s.pill, { backgroundColor: r.bg, borderColor: r.color }]}>
                      <Text style={[s.pillText, { color: r.color }]}>{r.label}</Text>
                    </View>
                    <View style={[s.pill, {
                      backgroundColor: isDone ? '#F0FDF4' : isActive ? '#F0F9FF' : '#F8FAFC',
                      borderColor: isDone ? '#10B981' : isActive ? '#93C5FD' : '#E2E8F0',
                    }]}>
                      <Text style={[s.pillText, { color: isDone ? '#10B981' : isActive ? '#0077B6' : '#94A3B8' }]}>
                        {isDone ? 'Delivered' : isActive ? (phase === 'pickup' ? 'Pickup' : 'Delivering') : 'Waiting'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            );
          })}
          <View style={{ height: 48 }} />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

// ─── STYLES ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1 },

  topHud: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  hudCard: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: 'rgba(255,255,255,0.97)', borderRadius: 18,
    paddingHorizontal: 12, paddingVertical: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 10, elevation: 10,
  },
  hudIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  hudLabel: { fontSize: 9, color: '#64748B', fontWeight: '800', letterSpacing: 1 },
  hudDest: { fontSize: 14, color: '#1A1A2E', fontWeight: '800', marginTop: 1 },
  hudMeta: { fontSize: 10, color: '#94A3B8', marginTop: 1 },
  hudRisk: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderRadius: 100, paddingHorizontal: 8, paddingVertical: 4,
  },
  hudRiskDot: { width: 6, height: 6, borderRadius: 3 },
  hudRiskText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },
  hudBtn: {
    width: 48, height: 48, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.97)', borderWidth: 1, borderColor: '#E2E8F0',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 10, elevation: 10,
  },
  livePulse: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#10B981' },

  progressStrip: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBar: { flex: 1, height: 4, backgroundColor: 'rgba(255,255,255,0.35)', borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#0077B6', borderRadius: 2 },
  progressText: {
    color: '#fff', fontSize: 10, fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3
  },

  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: SCREEN_H,
    backgroundColor: '#fff', borderTopLeftRadius: 26, borderTopRightRadius: 26,
    shadowColor: '#000', shadowOffset: { width: 0, height: -6 }, shadowOpacity: 0.12, shadowRadius: 18, elevation: 24,
  },
  handleWrap: { alignItems: 'center', paddingTop: 12, paddingBottom: 8 },
  handle: { width: 38, height: 4, backgroundColor: '#CBD5E1', borderRadius: 2 },

  peekWrap: { paddingHorizontal: 16, paddingBottom: 14 },
  peekRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  seqBadge: { width: 42, height: 42, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  seqText: { fontSize: 13, fontWeight: '800' },
  peekName: { fontSize: 15, fontWeight: '700', color: '#1A1A2E' },
  peekMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  expandBtn: {
    width: 32, height: 32, borderRadius: 8, backgroundColor: '#F8FAFC',
    borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center',
  },
  ctaBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#0077B6', borderRadius: 16, paddingVertical: 14,
    shadowColor: '#0077B6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
  },
  ctaText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  listTitle: { fontSize: 10, fontWeight: '800', color: '#94A3B8', letterSpacing: 1.2, marginBottom: 10, marginTop: 4 },
  listDot: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  listLine: { width: 2, flex: 1, marginVertical: 2, minHeight: 12 },
  listNum: { color: '#fff', fontSize: 10, fontWeight: '700' },
  listContent: { flex: 1, paddingBottom: 16 },
  listContentActive: {
    backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD',
    borderRadius: 12, padding: 10, marginBottom: 4,
  },
  listName: { fontSize: 13, fontWeight: '600', color: '#1A1A2E' },
  listMeta: { fontSize: 10, color: '#94A3B8', marginTop: 2 },

  pill: { borderRadius: 100, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1 },
  pillText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.4 },

  marker: {
    width: 28, height: 28, borderRadius: 7, borderWidth: 2,
    backgroundColor: '#64748B', borderColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 3, elevation: 4,
  },
  markerActive: {
    width: 36, height: 36, borderRadius: 10, borderWidth: 3,
    backgroundColor: '#0077B6', borderColor: '#fff',
    shadowOpacity: 0.35, shadowRadius: 6, elevation: 8,
  },
  markerDone: { backgroundColor: '#10B981', borderColor: '#fff' },
  markerNum: { color: '#fff', fontSize: 10, fontWeight: '700' },

  roBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D',
    borderRadius: 12, padding: 12,
  },
  roBannerText: { color: '#B45309', fontSize: 12, fontWeight: '600' },

  roBannerContainer: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    width: '100%',
  },
  logoutHudBtn: {
    width: 48, height: 48, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.97)', borderWidth: 1, borderColor: '#FEE2E2',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 10, elevation: 10,
  },
});

