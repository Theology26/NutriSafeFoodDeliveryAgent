import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, FlatList, Alert, ActivityIndicator, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import { useAuth } from '../../src/context/AuthContext';
import { useRouter } from 'expo-router';

interface School {
  id: number;
  name: string;
  latitude: string;
  longitude: string;
  demand: string;
  time_window_minutes: string;
  assigned_menu: string;
  food_category: string;
}

interface RouteStep {
  sequence: number;
  school_id: number;
  school_name: string;
  estimated_minutes: number;
  assigned_menu?: string;
}

const BLANK_SCHOOL: School = {
  id: Date.now(),
  name: '', latitude: '', longitude: '',
  demand: '80', time_window_minutes: '30',
  assigned_menu: '', food_category: '',
};

export default function DispatchScreen() {
  const { apiKey, apiUrl, role, logout } = useAuth();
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

  const [depotLat, setDepotLat] = useState('-7.9556');
  const [depotLng, setDepotLng] = useState('112.6133');
  const [depotSearch, setDepotSearch] = useState('');
  const [schools, setSchools] = useState<School[]>([
    { id: 1, name: 'SDN 01 Malang', latitude: '-7.9650', longitude: '112.6200', demand: '80', time_window_minutes: '30', assigned_menu: '', food_category: '' },
    { id: 2, name: 'SDN 02 Malang', latitude: '-7.9420', longitude: '112.6050', demand: '60', time_window_minutes: '45', assigned_menu: '', food_category: '' },
    { id: 3, name: 'MIN Malang', latitude: '-7.9780', longitude: '112.6340', demand: '100', time_window_minutes: '25', assigned_menu: '', food_category: '' },
  ]);
  const [couriers, setCouriers] = useState<any[]>([]);
  const [selectedCourierId, setSelectedCourierId] = useState<number | null>(null);
  const [availableMenus, setAvailableMenus] = useState<any[]>([]);
  const [route, setRoute] = useState<RouteStep[]>([]);
  const [loading, setLoading] = useState(false);
  const [modelType, setModelType] = useState('');
  const [inferenceMs, setInferenceMs] = useState(0);
  const [capacity, setCapacity] = useState('300');

  const fetchData = async () => {
    try {
      const headers = { 'X-API-Key': apiKey };
      
      const couriersRes = await axios.get(`${apiUrl}/api/couriers`, { headers });
      setCouriers(couriersRes.data || []);
      
      const menusRes = await axios.get(`${apiUrl}/api/menus`, { headers });
      setAvailableMenus(menusRes.data || []);
    } catch (e) {
      console.log('Error fetching metadata in Dispatch:', e);
    }
  };

  React.useEffect(() => {
    fetchData();
  }, []);

  const handleGeocode = async (query: string, type: 'depot' | number) => {
    if (!query.trim()) return;
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`;
      const res = await fetch(url, { headers: { 'User-Agent': 'NutriSafe-Logistics' } });
      const data = await res.json();
      if (data && data.length > 0) {
        const { lat, lon } = data[0];
        if (type === 'depot') {
          setDepotLat(lat);
          setDepotLng(lon);
        } else {
          updateSchool(type, 'latitude', lat);
          updateSchool(type, 'longitude', lon);
        }
        Alert.alert('Sukses', `Koordinat ditemukan: Lat ${lat}, Lng ${lon}`);
      } else {
        Alert.alert('Tidak Ditemukan', 'Lokasi tidak ditemukan. Coba ketik lebih spesifik.');
      }
    } catch (e: any) {
      Alert.alert('Error Geocoding', e.message || 'Gagal mencari lokasi.');
    }
  };

  const addSchool = () => {
    setSchools(prev => [...prev, { ...BLANK_SCHOOL, id: Date.now() }]);
  };

  const removeSchool = (id: number) => {
    setSchools(prev => prev.filter(s => s.id !== id));
  };

  const updateSchool = (id: number, field: keyof School, value: string) => {
    setSchools(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const optimizeRoute = async () => {
    if (role !== 'admin') {
      Alert.alert('Akses Terbatas', 'Hanya Admin yang dapat mengoptimalkan rute.');
      return;
    }
    const valid = schools.filter(s => s.name && s.latitude && s.longitude);
    if (valid.length === 0) {
      Alert.alert('Input Error', 'Add at least one complete school node.');
      return;
    }
    setLoading(true);
    setRoute([]);
    try {
      const payload = {
        depot_lat: parseFloat(depotLat),
        depot_lng: parseFloat(depotLng),
        vehicle_capacity: parseInt(capacity) || 300,
        max_time_minutes: 180,
        courier_id: selectedCourierId,
        schools: valid.map((s, i) => ({
          id: i + 1,
          name: s.name,
          latitude: parseFloat(s.latitude),
          longitude: parseFloat(s.longitude),
          demand: parseInt(s.demand) || 80,
          time_window_minutes: parseFloat(s.time_window_minutes) || 30,
          food_category: s.food_category || 'Basah',
          assigned_menu: s.assigned_menu || 'N/A',
        })),
      };
      const res = await axios.post(`${apiUrl}/api/routing/optimize`, payload, {
        headers: { 'X-API-Key': apiKey },
      });
      setRoute(res.data.route || []);
      setModelType(res.data.model_type || '');
      setInferenceMs(res.data.inference_time_ms || 0);
      Alert.alert('Sukses', 'Rute berhasil dioptimalkan dan disimpan!');
    } catch (e: any) {
      Alert.alert('Route Error', e.response?.data?.error || e.message || 'Routing failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView style={s.scroll} contentContainerStyle={s.content}>
        {/* Header */}
        <View style={[s.header, { justifyContent: 'space-between', alignItems: 'center', width: '100%', flexDirection: 'row' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={s.headerIcon}>
              <Ionicons name="navigate" size={20} color="#0077B6" />
            </View>
            <View>
              <Text style={s.title}>Delivery Dispatch</Text>
              <Text style={s.sub}>A2C Fleet Route Optimizer</Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleLogout} style={s.logoutBtn}>
            <Ionicons name="log-out-outline" size={16} color="#ef4444" />
            <Text style={s.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {role !== 'admin' && (
          <View style={s.roBanner}>
            <Ionicons name="eye" size={16} color="#B45309" />
            <Text style={s.roBannerText}>Mode Read-Only (Akses Khusus Admin)</Text>
          </View>
        )}

        {/* Depot */}
        <View style={s.card}>
          <Text style={s.cardTitle}>📍 Depot Coordinates</Text>

          <Text style={s.label}>CARI ALAMAT DAPUR</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, marginBottom: 8 }}>
            <TextInput
              style={[s.input, { flex: 1, marginBottom: 0 }]}
              value={depotSearch}
              onChangeText={setDepotSearch}
              placeholder="Masukkan alamat dapur (misal: Universitas Brawijaya)..."
              placeholderTextColor="rgba(148,163,184,0.4)"
              editable={role === 'admin'}
            />
            <TouchableOpacity
              onPress={() => handleGeocode(depotSearch, 'depot')}
              disabled={role !== 'admin' || !depotSearch.trim()}
              style={[s.searchBtn, (role !== 'admin' || !depotSearch.trim()) && { opacity: 0.5 }]}
            >
              <Ionicons name="search" size={16} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={s.row}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={s.label}>LATITUDE</Text>
              <TextInput style={s.input} value={depotLat} onChangeText={setDepotLat}
                keyboardType="numeric" placeholderTextColor="rgba(148,163,184,0.4)" editable={role === 'admin'} />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={s.label}>LONGITUDE</Text>
              <TextInput style={s.input} value={depotLng} onChangeText={setDepotLng}
                keyboardType="numeric" placeholderTextColor="rgba(148,163,184,0.4)" editable={role === 'admin'} />
            </View>
          </View>
          <Text style={s.label}>VEHICLE CAPACITY (PORTIONS)</Text>
          <TextInput style={s.input} value={capacity} onChangeText={setCapacity}
            keyboardType="numeric" placeholderTextColor="rgba(148,163,184,0.4)" editable={role === 'admin'} />
        </View>

        {/* Courier Selection */}
        <View style={s.card}>
          <Text style={s.cardTitle}>🚚 Assign Courier</Text>
          {role === 'admin' ? (
            <View style={{ marginTop: 8 }}>
              <Text style={s.label}>PILIH KURIR UNTUK RUTE INI</Text>
              {couriers.length > 0 ? (
                <View style={s.dropdownContainer}>
                  {couriers.map((c) => {
                    const isSelected = selectedCourierId === c.id;
                    return (
                      <TouchableOpacity
                        key={c.id}
                        onPress={() => setSelectedCourierId(c.id)}
                        style={[s.courierPill, isSelected && s.courierPillActive]}
                      >
                        <Ionicons name="person" size={12} color={isSelected ? '#fff' : '#64748B'} />
                        <Text style={[s.courierPillText, isSelected && { color: '#fff' }]}>
                          {c.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <Text style={s.emptyText}>Tidak ada kurir aktif.</Text>
              )}
            </View>
          ) : (
            <View style={{ marginTop: 4 }}>
              {selectedCourierId ? (
                <Text style={s.assignedCourierText}>
                  Kurir Ditunjuk: {couriers.find(c => c.id === selectedCourierId)?.name || `ID ${selectedCourierId}`}
                </Text>
              ) : (
                <Text style={s.emptyText}>Belum ada kurir ditunjuk.</Text>
              )}
            </View>
          )}
        </View>

        {/* Schools */}
        <View style={s.card}>
          <View style={s.cardHeader}>
            <Text style={s.cardTitle}>🏫 School Nodes ({schools.length})</Text>
            {role === 'admin' && (
              <TouchableOpacity onPress={addSchool} style={s.addBtn}>
                <Ionicons name="add" size={16} color="#818cf8" />
                <Text style={s.addBtnText}>Add</Text>
              </TouchableOpacity>
            )}
          </View>
          {schools.map((school, idx) => (
            <View key={school.id} style={s.schoolCard}>
              <View style={s.schoolHeader}>
                <View style={s.seqBadge}><Text style={s.seqText}>{idx + 1}</Text></View>
                <TextInput
                  style={[s.input, { flex: 1, marginLeft: 8, marginBottom: 0 }]}
                  value={school.name}
                  onChangeText={(v) => updateSchool(school.id, 'name', v)}
                  placeholder="School name / address..."
                  placeholderTextColor="rgba(148,163,184,0.3)"
                  editable={role === 'admin'}
                />
                {role === 'admin' && (
                  <TouchableOpacity
                    onPress={() => handleGeocode(school.name, school.id)}
                    disabled={!school.name.trim()}
                    style={[s.schoolSearchBtn, !school.name.trim() && { opacity: 0.5 }]}
                  >
                    <Ionicons name="search" size={14} color="#0077B6" />
                  </TouchableOpacity>
                )}
                {role === 'admin' && (
                  <TouchableOpacity onPress={() => removeSchool(school.id)} style={{ marginLeft: 8 }}>
                    <Ionicons name="close-circle" size={20} color="#ef4444" />
                  </TouchableOpacity>
                )}
              </View>

              <View style={s.row}>
                <View style={{ flex: 1, marginRight: 6 }}>
                  <Text style={s.label}>LAT</Text>
                  <TextInput style={s.input} value={school.latitude} keyboardType="numeric"
                    onChangeText={(v) => updateSchool(school.id, 'latitude', v)}
                    placeholderTextColor="rgba(148,163,184,0.3)" placeholder="-7.96" editable={role === 'admin'} />
                </View>
                <View style={{ flex: 1, marginHorizontal: 6 }}>
                  <Text style={s.label}>LNG</Text>
                  <TextInput style={s.input} value={school.longitude} keyboardType="numeric"
                    onChangeText={(v) => updateSchool(school.id, 'longitude', v)}
                    placeholderTextColor="rgba(148,163,184,0.3)" placeholder="112.61" editable={role === 'admin'} />
                </View>
                <View style={{ flex: 1, marginLeft: 6 }}>
                  <Text style={s.label}>DEMAND</Text>
                  <TextInput style={s.input} value={school.demand} keyboardType="numeric"
                    onChangeText={(v) => updateSchool(school.id, 'demand', v)}
                    placeholderTextColor="rgba(148,163,184,0.3)" placeholder="80" editable={role === 'admin'} />
                </View>
              </View>

              {/* Menu Assignment */}
              <View style={{ marginTop: 8 }}>
                <Text style={s.label}>ASSIGN MENU</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
                  {availableMenus.map((m) => {
                    const isSelected = school.assigned_menu === m.suggested_menu;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        onPress={() => {
                          if (role === 'admin') {
                            updateSchool(school.id, 'assigned_menu', m.suggested_menu);
                            updateSchool(school.id, 'food_category', m.category || 'Basah');
                          }
                        }}
                        style={[s.menuPill, isSelected && s.menuPillActive]}
                      >
                        <Text style={[s.menuPillText, isSelected && { color: '#fff' }]}>
                          {m.suggested_menu} ({m.category || 'Basah'})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  {availableMenus.length === 0 && (
                    <Text style={{ fontSize: 11, color: '#94A3B8', fontStyle: 'italic' }}>
                      Belum ada menu ready di dapur.
                    </Text>
                  )}
                </ScrollView>
              </View>
            </View>
          ))}
        </View>

        {/* Optimize Button */}
        {role === 'admin' && (
          <TouchableOpacity onPress={optimizeRoute} disabled={loading} style={[s.btn, loading && { opacity: 0.5 }]}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="flash" size={18} color="#fff" />
                <Text style={s.btnText}>Optimize Route with A2C</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Route Result */}
        {route.length > 0 && (
          <View style={s.card}>
            <View style={s.cardHeader}>
              <Text style={s.cardTitle}>🗺 Optimized Route</Text>
              <View style={s.chip}>
                <Text style={s.chipText}>{inferenceMs.toFixed(0)}ms</Text>
              </View>
            </View>
            <Text style={s.modelBadge}>{modelType}</Text>

            {route.map((step, i) => (
              <View key={step.sequence} style={s.routeStep}>
                <View style={s.routeLeft}>
                  <View style={s.routeNum}>
                    <Text style={s.routeNumText}>{step.sequence}</Text>
                  </View>
                  {i < route.length - 1 && <View style={s.routeLine} />}
                </View>
                <View style={s.routeInfo}>
                  <Text style={s.routeName}>{step.school_name}</Text>
                  <Text style={s.routeTime}>ETA: {step.estimated_minutes} min · Menu: {step.assigned_menu || 'N/A'}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAFAF5' },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  headerIcon: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD',
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontSize: 20, fontWeight: '800', color: '#1A1A2E' },
  sub: { fontSize: 12, color: '#64748B', marginTop: 2 },

  roBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D',
    borderRadius: 12, padding: 12, marginBottom: 16,
  },
  roBannerText: { color: '#B45309', fontSize: 12, fontWeight: '600' },

  searchBtn: {
    backgroundColor: '#0077B6', borderRadius: 10,
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
  },
  schoolSearchBtn: {
    backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD',
    borderRadius: 8, width: 34, height: 34, alignItems: 'center', justifyContent: 'center',
    marginLeft: 8,
  },
  dropdownContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  courierPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0',
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6,
  },
  courierPillActive: { backgroundColor: '#0077B6', borderColor: '#0077B6' },
  courierPillText: { fontSize: 11, color: '#475569', fontWeight: '500' },
  assignedCourierText: { fontSize: 13, color: '#1A1A2E', fontWeight: '600', marginTop: 4 },
  emptyText: { fontSize: 12, color: '#94A3B8', fontStyle: 'italic' },
  menuPill: {
    backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0',
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8,
  },
  menuPillActive: { backgroundColor: '#0077B6', borderColor: '#0077B6' },
  menuPillText: { fontSize: 11, color: '#475569', fontWeight: '500' },

  card: {
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0',
    borderRadius: 16, padding: 16, marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  cardTitle: { fontSize: 13, fontWeight: '700', color: '#1A1A2E' },

  label: { fontSize: 9, fontWeight: '700', color: '#64748B', letterSpacing: 1.5, marginBottom: 6, marginTop: 10 },
  input: {
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0',
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9,
    color: '#1A1A2E', fontSize: 13, marginBottom: 4,
  },
  row: { flexDirection: 'row', marginTop: 4 },

  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD',
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5,
  },
  addBtnText: { color: '#0077B6', fontSize: 11, fontWeight: '600' },

  schoolCard: {
    backgroundColor: '#F8FAFC', borderRadius: 12, padding: 10,
    marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0',
  },
  schoolHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  seqBadge: {
    width: 24, height: 24, borderRadius: 8, backgroundColor: '#F0F9FF',
    alignItems: 'center', justifyContent: 'center',
  },
  seqText: { color: '#0077B6', fontSize: 11, fontWeight: '700' },

  btn: {
    backgroundColor: '#0077B6', borderRadius: 16, paddingVertical: 15,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 16,
    shadowColor: '#0077B6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
  },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  chip: {
    backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0',
    borderRadius: 100, paddingHorizontal: 8, paddingVertical: 3,
  },
  chipText: { color: '#10B981', fontSize: 9, fontWeight: '700' },
  modelBadge: { color: '#0077B6', fontSize: 10, fontWeight: '600', marginBottom: 12, fontStyle: 'italic' },

  routeStep: { flexDirection: 'row', gap: 12, marginBottom: 4 },
  routeLeft: { alignItems: 'center', width: 32 },
  routeNum: {
    width: 28, height: 28, borderRadius: 8, backgroundColor: '#F0F9FF',
    borderWidth: 1, borderColor: '#BAE6FD', alignItems: 'center', justifyContent: 'center',
  },
  routeNumText: { color: '#0077B6', fontSize: 11, fontWeight: '700' },
  routeLine: { width: 2, flex: 1, backgroundColor: '#E2E8F0', marginVertical: 2 },
  routeInfo: { flex: 1, paddingBottom: 12 },
  routeName: { color: '#1A1A2E', fontSize: 13, fontWeight: '600' },
  routeTime: { color: '#64748B', fontSize: 11, marginTop: 2 },

  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FEE2E2',
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6,
  },
  logoutText: { color: '#ef4444', fontSize: 11, fontWeight: '600' },
});
