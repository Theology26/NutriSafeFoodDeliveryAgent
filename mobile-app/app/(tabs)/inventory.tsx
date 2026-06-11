import React, { useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet,
  Image, Alert, ActivityIndicator, Animated, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import axios from 'axios';
import { useAuth } from '../../src/context/AuthContext';
import { useRouter } from 'expo-router';

interface IngredientItem {
  name: string;
  quantity: string;
  risk_level: string;
}

const RISK_CONFIG: Record<string, { color: string; bg: string; border: string }> = {
  high: { color: '#EF4444', bg: '#FEF2F2', border: '#FECACA' },
  med: { color: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A' },
  medium: { color: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A' },
  low: { color: '#10B981', bg: '#F0FDF4', border: '#BBF7D0' },
};

const getRisk = (risk: string) => RISK_CONFIG[risk?.toLowerCase()] || RISK_CONFIG.low;

export default function InventoryScreen() {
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

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [ingredients, setIngredients] = useState<IngredientItem[]>([]);
  const [urgencyMin, setUrgencyMin] = useState(0);
  const [menu, setMenu] = useState<{ suggested_menu: string; reasoning: string } | null>(null);
  const [scanInfo, setScanInfo] = useState('');
  const scanAnim = useRef(new Animated.Value(0)).current;

  // Menu Cooked Today States
  const [activeMenu, setActiveMenu] = useState<{ suggested_menu: string; category: string; epsilon_score: number; reasoning: string } | null>(null);
  const [cookingMenu, setCookingMenu] = useState('');
  const [savingMenu, setSavingMenu] = useState(false);

  // New States for stock & editing drafts
  const [dbIngredients, setDbIngredients] = useState<any[]>([]);
  const [loadingStock, setLoadingStock] = useState(false);
  const [selectedIngredients, setSelectedIngredients] = useState<string[]>([]);
  const [draftItems, setDraftItems] = useState<IngredientItem[]>([]);
  const [isEditingDraft, setIsEditingDraft] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  const fetchDbIngredients = async () => {
    if (!apiUrl || !apiKey) return;
    setLoadingStock(true);
    try {
      const res = await axios.get(`${apiUrl}/api/inventory/items`, {
        headers: { 'X-API-Key': apiKey },
      });
      setDbIngredients(res.data || []);
    } catch (e) {
      console.log('Failed to fetch DB stock:', e);
    } finally {
      setLoadingStock(false);
    }
  };

  const updateDraftItem = (index: number, key: keyof IngredientItem, value: string) => {
    const next = [...draftItems];
    next[index] = { ...next[index], [key]: value };
    setDraftItems(next);
  };

  const deleteDraftItem = (index: number) => {
    const next = draftItems.filter((_, i) => i !== index);
    setDraftItems(next);
  };

  const addDraftItem = () => {
    setDraftItems([...draftItems, { name: '', quantity: '', risk_level: 'low' }]);
  };

  const handleSaveDraft = async () => {
    if (draftItems.length === 0) {
      Alert.alert('Peringatan', 'Draf bahan makanan tidak boleh kosong.');
      return;
    }
    const hasEmptyName = draftItems.some(item => !item.name.trim());
    if (hasEmptyName) {
      Alert.alert('Peringatan', 'Nama bahan makanan tidak boleh kosong.');
      return;
    }

    setSavingDraft(true);
    try {
      const res = await axios.post(`${apiUrl}/api/inventory`, {
        urgency_min: urgencyMin,
        items: draftItems
      }, {
        headers: { 'X-API-Key': apiKey }
      });

      if (res.data?.success) {
        Alert.alert('Sukses', 'Draf bahan makanan berhasil disimpan ke database!');
        setIngredients(draftItems);
        setDraftItems([]);
        setIsEditingDraft(false);
        fetchDbIngredients();
      }
    } catch (e: any) {
      Alert.alert('Gagal Menyimpan Draf', e.response?.data?.error || e.message);
    } finally {
      setSavingDraft(false);
    }
  };

  const fetchActiveMenu = async () => {
    try {
      const res = await axios.get(`${apiUrl}/api/menu/active`, {
        headers: { 'X-API-Key': apiKey },
      });
      if (res.data?.success && res.data?.menu) {
        setActiveMenu(res.data.menu);
        setCookingMenu(res.data.menu.suggested_menu);
      }
    } catch (e) {
      console.log('No active menu fetched on mount:', e);
    }
  };

  React.useEffect(() => {
    fetchActiveMenu();
    fetchDbIngredients();
  }, [apiUrl, apiKey]);

  const handleSaveActiveMenu = async () => {
    if (!cookingMenu.trim()) return;
    setSavingMenu(true);
    try {
      // 1. Calculate category and epsilon score
      const calcRes = await axios.post(`${apiUrl}/api/decision/calculate-epsilon`, {
        menu_name: cookingMenu.trim()
      }, {
        headers: { 'X-API-Key': apiKey }
      });
      
      const { category, epsilon_score, reasoning } = calcRes.data;
      
      // 2. Save active menu
      const saveRes = await axios.post(`${apiUrl}/api/menu/active`, {
        suggested_menu: cookingMenu.trim(),
        category,
        epsilon_score,
        reasoning
      }, {
        headers: { 'X-API-Key': apiKey }
      });
      
      if (saveRes.data?.success) {
        if (selectedIngredients.length > 0) {
          try {
            await axios.post(`${apiUrl}/api/inventory/consume`, {
              menu_name: cookingMenu.trim(),
              ingredients: selectedIngredients
            }, {
              headers: { 'X-API-Key': apiKey }
            });
            setSelectedIngredients([]);
            fetchDbIngredients();
          } catch (consumeErr: any) {
            console.log('Failed to consume ingredients:', consumeErr);
          }
        }
        
        const msg = selectedIngredients.length > 0
          ? 'Menu aktif hari ini berhasil disimpan dan bahan yang digunakan telah dikurangi!'
          : 'Menu aktif hari ini berhasil disimpan dan disinkronkan!';
        setActiveMenu(saveRes.data.menu);
        Alert.alert('Sukses', msg);
      }
    } catch (e: any) {
      Alert.alert('Gagal Menyimpan Menu', e.response?.data?.error || e.message);
    } finally {
      setSavingMenu(false);
    }
  };

  const pickImage = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Denied', 'Please allow access in Settings.');
      return;
    }
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.85, mediaTypes: ImagePicker.MediaTypeOptions.Images })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.85, mediaTypes: ImagePicker.MediaTypeOptions.Images });

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
      setIngredients([]);
      setMenu(null);
      setScanInfo('');
    }
  };

  const runScanAnimation = () => {
    scanAnim.setValue(0);
    Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, { toValue: 1, duration: 1800, useNativeDriver: true }),
        Animated.timing(scanAnim, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    ).start();
  };

  const scanImage = async () => {
    if (!imageUri) return;
    setScanning(true);
    setScanInfo('Uploading to Go Gateway...');
    runScanAnimation();

    const formData = new FormData();
    formData.append('file', {
      uri: imageUri,
      name: 'receipt.jpg',
      type: 'image/jpeg',
    } as any);

    try {
      setScanInfo('Analyzing with Llama-3.2-Vision...');
      const res = await axios.post(`${apiUrl}/api/vision/analyze-draft`, formData, {
        headers: { 'Content-Type': 'multipart/form-data', 'X-API-Key': apiKey },
        timeout: 120000,
      });
      setDraftItems(res.data.items || []);
      setUrgencyMin(res.data.urgency_min || 0);
      setIsEditingDraft(true);
      setScanInfo(`✅ ${(res.data.items || []).length} items extracted — review draft below`);
    } catch (e: any) {
      setScanInfo('❌ Scan failed');
      Alert.alert('Scan Error', e.response?.data?.error || e.message);
    } finally {
      setScanning(false);
    }
  };

  const getMenuSuggestion = async () => {
    setSuggesting(true);
    setMenu(null);
    try {
      const res = await axios.post(`${apiUrl}/api/decision/suggest-menu`, {}, {
        headers: { 'X-API-Key': apiKey },
        timeout: 180000,
      });
      setMenu(res.data);
    } catch (e: any) {
      Alert.alert('AI Error', e.response?.data?.error || e.message);
    } finally {
      setSuggesting(false);
    }
  };

  const scanLineY = scanAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 200] });

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView style={s.scroll} contentContainerStyle={s.content}>
        {/* Header */}
        <View style={[s.header, { justifyContent: 'space-between', alignItems: 'center', width: '100%', flexDirection: 'row' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={s.headerIcon}>
              <Ionicons name="scan" size={20} color="#10B981" />
            </View>
            <View>
              <Text style={s.title}>Inventory Scan</Text>
              <Text style={s.sub}>Vision AI · Llama-3.2-90B</Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleLogout} style={s.logoutBtn}>
            <Ionicons name="log-out-outline" size={16} color="#ef4444" />
            <Text style={s.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {role !== 'kitchen' && (
          <View style={s.roBanner}>
            <Ionicons name="eye" size={16} color="#B45309" />
            <Text style={s.roBannerText}>Mode Read-Only (Akses Khusus Kitchen)</Text>
          </View>
        )}

        {/* Menu Masak Hari Ini Card */}
        <View style={s.card}>
          <Text style={s.cardTitle}>🍳 Menu Masak Hari Ini</Text>
          {activeMenu ? (
            <View style={s.activeMenuBox}>
              <View style={s.activeMenuRow}>
                <Text style={s.activeMenuName}>{activeMenu.suggested_menu}</Text>
                <View style={[s.pill, { backgroundColor: '#E0F2FE', borderColor: '#0284C7' }]}>
                  <Text style={[s.pillText, { color: '#0369A1' }]}>{activeMenu.category || 'N/A'}</Text>
                </View>
              </View>
              {activeMenu.epsilon_score !== undefined && (
                <Text style={s.epsilonLabel}>Epsilon Safety Score: <Text style={{fontWeight: '700'}}>{activeMenu.epsilon_score.toFixed(2)}</Text></Text>
              )}
              {!!activeMenu.reasoning && (
                <Text style={s.activeMenuReason}>{activeMenu.reasoning}</Text>
              )}
            </View>
          ) : (
            <Text style={s.emptyMenuText}>Belum ada menu aktif hari ini.</Text>
          )}

          {role === 'kitchen' && (
            <View style={{ marginTop: 8 }}>
              <Text style={s.label}>INPUT MENU BARU</Text>
              <TextInput
                style={s.textInput}
                value={cookingMenu}
                onChangeText={setCookingMenu}
                placeholder="Nasi Goreng, Ayam Bakar, dll..."
                placeholderTextColor="#94A3B8"
              />
              
              {dbIngredients.length > 0 && (
                <View style={{ marginTop: 12 }}>
                  <Text style={s.label}>PILIH BAHAN YANG DIGUNAKAN (DB):</Text>
                  <View style={s.pillContainer}>
                    {dbIngredients.map((item, i) => {
                      const isSelected = selectedIngredients.includes(item.name);
                      return (
                        <TouchableOpacity
                          key={item.id || i}
                          onPress={() => {
                            if (isSelected) {
                              setSelectedIngredients(selectedIngredients.filter(n => n !== item.name));
                            } else {
                              setSelectedIngredients([...selectedIngredients, item.name]);
                            }
                          }}
                          style={[
                            s.selectablePill,
                            isSelected && { backgroundColor: '#10B981', borderColor: '#10B981' }
                          ]}
                        >
                          <Ionicons
                            name={isSelected ? "checkmark-circle" : "ellipse-outline"}
                            size={12}
                            color={isSelected ? "#fff" : "#64748B"}
                          />
                          <Text style={[
                            s.selectablePillText,
                            isSelected && { color: '#ffffff', fontWeight: '700' }
                          ]}>
                            {item.name} ({item.quantity || 'N/A'})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              <TouchableOpacity
                onPress={handleSaveActiveMenu}
                disabled={savingMenu || !cookingMenu.trim()}
                style={[s.btn, { marginTop: 10 }, (savingMenu || !cookingMenu.trim()) && { opacity: 0.5 }]}
              >
                {savingMenu ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="save" size={16} color="#fff" />
                    <Text style={s.btnText}>Simpan & Aktifkan Menu</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Image Zone */}
        <View style={s.card}>
          <Text style={s.cardTitle}>📷 Receipt / Invoice Image</Text>

          <View style={s.imageZone}>
            {imageUri ? (
              <View style={{ flex: 1, overflow: 'hidden', borderRadius: 14 }}>
                <Image source={{ uri: imageUri }} style={s.preview} />
                {scanning && (
                  <Animated.View style={[s.scanLine, { transform: [{ translateY: scanLineY }] }]} />
                )}
                <View style={s.imageOverlay}>
                  <View style={s.imageBadge}>
                    <Ionicons name="checkmark-circle" size={14} color="#818cf8" />
                    <Text style={s.imageBadgeText}>Image Ready</Text>
                  </View>
                </View>
              </View>
            ) : (
              <View style={s.emptyZone}>
                <Ionicons name="cloud-upload-outline" size={36} color="#334155" />
                <Text style={s.emptyTitle}>Tap to upload or take a photo</Text>
                <Text style={s.emptySub}>PNG · JPG · JPEG</Text>
              </View>
            )}
          </View>

          {role === 'kitchen' && (
            <View style={s.pickerRow}>
              <TouchableOpacity onPress={() => pickImage(true)} style={[s.pickerBtn, { flex: 1, marginRight: 8 }]}>
                <Ionicons name="camera" size={16} color="#818cf8" />
                <Text style={s.pickerText}>Camera</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => pickImage(false)} style={[s.pickerBtn, { flex: 1, marginLeft: 8 }]}>
                <Ionicons name="images" size={16} color="#818cf8" />
                <Text style={s.pickerText}>Gallery</Text>
              </TouchableOpacity>
            </View>
          )}

          {!!scanInfo && (
            <View style={s.infoBox}>
              <View style={s.infoDot} />
              <Text style={s.infoText}>{scanInfo}</Text>
            </View>
          )}

          {role === 'kitchen' && (
            <TouchableOpacity
              onPress={scanImage}
              disabled={!imageUri || scanning}
              style={[s.btn, (!imageUri || scanning) && { opacity: 0.4 }]}
            >
              {scanning
                ? <ActivityIndicator color="#fff" />
                : <><Ionicons name="flash" size={16} color="#fff" /><Text style={s.btnText}>Scan with Vision AI</Text></>
              }
            </TouchableOpacity>
          )}
        </View>

        {/* Draft Editor View */}
        {isEditingDraft && (
          <View style={s.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={s.cardTitle}>✏️ Edit Draf Pindaian</Text>
              <TouchableOpacity onPress={addDraftItem} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="add" size={16} color="#0077B6" />
                <Text style={{ color: '#0077B6', fontSize: 12, fontWeight: '700' }}>Tambah</Text>
              </TouchableOpacity>
            </View>
            
            <View style={{ marginBottom: 12 }}>
              <Text style={s.label}>URGENCY (MENIT SISA SIMPAN)</Text>
              <TextInput
                style={s.textInput}
                value={urgencyMin.toString()}
                onChangeText={(val) => setUrgencyMin(parseInt(val, 10) || 0)}
                keyboardType="numeric"
              />
            </View>

            {draftItems.map((item, i) => (
              <View key={i} style={s.draftRow}>
                <View style={{ flex: 2, marginRight: 6 }}>
                  <Text style={s.fieldLabel}>Nama Bahan</Text>
                  <TextInput
                    style={s.draftInput}
                    value={item.name}
                    onChangeText={(val) => updateDraftItem(i, 'name', val)}
                    placeholder="Contoh: Wortel"
                  />
                </View>
                <View style={{ flex: 1.2, marginRight: 6 }}>
                  <Text style={s.fieldLabel}>Jumlah</Text>
                  <TextInput
                    style={s.draftInput}
                    value={item.quantity}
                    onChangeText={(val) => updateDraftItem(i, 'quantity', val)}
                    placeholder="2 kg, 10 pcs"
                  />
                </View>
                <View style={{ flex: 1.5, marginRight: 6 }}>
                  <Text style={s.fieldLabel}>Risiko</Text>
                  <View style={s.riskSelector}>
                    {['low', 'medium', 'high'].map((r) => (
                      <TouchableOpacity
                        key={r}
                        onPress={() => updateDraftItem(i, 'risk_level', r)}
                        style={[
                          s.riskSelectorBtn,
                          item.risk_level?.toLowerCase() === r && {
                            backgroundColor: getRisk(r).color,
                            borderColor: getRisk(r).color,
                          }
                        ]}
                      >
                        <Text style={[
                          s.riskSelectorText,
                          item.risk_level?.toLowerCase() === r && { color: '#ffffff' }
                        ]}>
                          {r === 'medium' ? 'med' : r}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => deleteDraftItem(i)}
                  style={s.draftDeleteBtn}
                >
                  <Ionicons name="trash-outline" size={18} color="#ef4444" />
                </TouchableOpacity>
              </View>
            ))}

            <View style={s.divider} />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => {
                  setIsEditingDraft(false);
                  setDraftItems([]);
                }}
                style={[s.btn, { flex: 1, backgroundColor: '#64748B', shadowColor: '#64748B' }]}
              >
                <Text style={s.btnText}>Batal</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                onPress={handleSaveDraft}
                disabled={savingDraft}
                style={[s.btn, { flex: 1.5 }, savingDraft && { opacity: 0.5 }]}
              >
                {savingDraft ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="save" size={16} color="#fff" />
                    <Text style={s.btnText}>Simpan ke DB</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Results */}
        {!isEditingDraft && ingredients.length > 0 && (
          <View style={s.card}>
            <View style={s.cardHeader}>
              <Text style={s.cardTitle}>📋 Hasil Scan Terakhir</Text>
              <View style={[s.chip, { borderColor: 'rgba(245,158,11,0.3)', backgroundColor: 'rgba(245,158,11,0.1)' }]}>
                <Text style={[s.chipText, { color: '#fbbf24' }]}>⏱ {urgencyMin}m</Text>
              </View>
            </View>

            {ingredients.map((item, i) => {
              const risk = getRisk(item.risk_level);
              return (
                <View key={i} style={s.ingredientRow}>
                  <View style={[s.riskDot, { backgroundColor: risk.color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.ingredientName}>{item.name}</Text>
                    <Text style={s.ingredientQty}>{item.quantity || 'N/A'}</Text>
                  </View>
                  <View style={[s.riskBadge, { backgroundColor: risk.bg, borderColor: risk.border }]}>
                    <Text style={[s.riskText, { color: risk.color }]}>{item.risk_level || 'low'}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Database Stock */}
        <View style={s.card}>
          <View style={s.cardHeader}>
            <Text style={s.cardTitle}>📦 Stok Bahan Makanan (Database)</Text>
            {loadingStock && <ActivityIndicator color="#0077B6" size="small" />}
          </View>

          {dbIngredients.length === 0 ? (
            <Text style={s.emptyMenuText}>Belum ada bahan makanan di database. Silakan scan nota terlebih dahulu.</Text>
          ) : (
            <View>
              {dbIngredients.map((item, i) => {
                const risk = getRisk(item.risk_level);
                return (
                  <View key={item.id || item.ID || i} style={s.ingredientRow}>
                    <View style={[s.riskDot, { backgroundColor: risk.color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.ingredientName}>{item.name}</Text>
                      <Text style={s.ingredientQty}>{item.quantity || 'N/A'}</Text>
                    </View>
                    <View style={[s.riskBadge, { backgroundColor: risk.bg, borderColor: risk.border }]}>
                      <Text style={[s.riskText, { color: risk.color }]}>{item.risk_level || 'low'}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {dbIngredients.length > 0 && <View style={s.divider} />}

          {role === 'kitchen' && (
            <TouchableOpacity
              onPress={getMenuSuggestion}
              disabled={suggesting}
              style={[s.secondaryBtn, suggesting && { opacity: 0.5 }]}
            >
              {suggesting ? (
                <ActivityIndicator color="#818cf8" size="small" />
              ) : (
                <>
                  <Ionicons name="bulb" size={16} color="#818cf8" />
                  <Text style={s.secondaryBtnText}>Ask Nemotron for Meal Plan</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* AI Menu Output */}
        {menu && (
          <View style={[s.card, { borderColor: 'rgba(99,102,241,0.2)' }]}>
            <View style={s.menuTop}>
              <View style={s.menuIcon}>
                <Ionicons name="sparkles" size={18} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.menuLabel}>NEMOTRON-70B</Text>
                <Text style={s.menuDishName}>{menu.suggested_menu}</Text>
              </View>
            </View>
            <View style={s.divider} />
            <Text style={s.menuReasoning}>{menu.reasoning}</Text>

            {role === 'kitchen' && (
              <TouchableOpacity
                style={s.useRecBtn}
                onPress={() => {
                  setCookingMenu(menu.suggested_menu);
                  Alert.alert('Info', 'Rekomendasi disalin ke Menu Masak Hari Ini');
                }}
              >
                <Ionicons name="checkmark-done-circle" size={16} color="#0077B6" />
                <Text style={s.useRecBtnText}>Gunakan Rekomendasi Ini</Text>
              </TouchableOpacity>
            )}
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
  content: { padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  headerIcon: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0',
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

  activeMenuBox: {
    backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 8,
  },
  activeMenuRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  activeMenuName: { fontSize: 15, fontWeight: '800', color: '#1A1A2E', flex: 1, marginRight: 8 },
  epsilonLabel: { fontSize: 11, color: '#64748B', marginBottom: 6 },
  activeMenuReason: { fontSize: 12, color: '#475569', lineHeight: 18, fontStyle: 'italic' },
  emptyMenuText: { fontSize: 13, color: '#94A3B8', fontStyle: 'italic', marginBottom: 12 },
  textInput: {
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1',
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10,
    color: '#1A1A2E', fontSize: 13, marginTop: 4,
  },

  useRecBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD',
    borderRadius: 10, paddingVertical: 8, marginTop: 12,
  },
  useRecBtnText: { color: '#0077B6', fontSize: 12, fontWeight: '700' },

  card: {
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0',
    borderRadius: 16, padding: 16, marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  cardTitle: { fontSize: 13, fontWeight: '700', color: '#1A1A2E', marginBottom: 12 },

  imageZone: {
    height: 200, borderRadius: 16, overflow: 'hidden',
    backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  preview: { width: '100%', height: '100%', resizeMode: 'cover' },
  scanLine: {
    position: 'absolute', left: 0, right: 0, height: 2,
    backgroundColor: '#0077B6',
    shadowColor: '#0077B6', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 8,
  },
  imageOverlay: {
    position: 'absolute', inset: 0, backgroundColor: 'rgba(250,250,245,0.6)',
    alignItems: 'center', justifyContent: 'center',
  },
  imageBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD',
    borderRadius: 100, paddingHorizontal: 12, paddingVertical: 6,
  },
  imageBadgeText: { color: '#0077B6', fontSize: 12, fontWeight: '600' },
  emptyZone: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  emptyTitle: { color: '#64748B', fontSize: 13, fontWeight: '600' },
  emptySub: { color: '#94A3B8', fontSize: 11 },

  pickerRow: { flexDirection: 'row', marginBottom: 12 },
  pickerBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD',
    borderRadius: 12, paddingVertical: 10,
  },
  pickerText: { color: '#0077B6', fontSize: 13, fontWeight: '600' },

  infoBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD',
    borderRadius: 10, padding: 10, marginBottom: 12,
  },
  infoDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#0077B6' },
  infoText: { color: '#0077B6', fontSize: 11, fontWeight: '500', flex: 1 },

  btn: {
    backgroundColor: '#0077B6', borderRadius: 14, paddingVertical: 14,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    shadowColor: '#0077B6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 8,
  },
  btnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  ingredientRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  riskDot: { width: 8, height: 8, borderRadius: 4 },
  ingredientName: { color: '#1A1A2E', fontSize: 13, fontWeight: '600' },
  ingredientQty: { color: '#64748B', fontSize: 10, marginTop: 2 },
  riskBadge: { borderRadius: 100, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1 },
  riskText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },

  chip: {
    backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0',
    borderRadius: 100, paddingHorizontal: 8, paddingVertical: 3,
  },
  chipText: { color: '#10B981', fontSize: 9, fontWeight: '700' },

  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 12 },

  secondaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD',
    borderRadius: 14, paddingVertical: 12,
  },
  secondaryBtnText: { color: '#0077B6', fontSize: 13, fontWeight: '600' },

  menuTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  menuIcon: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#0077B6', alignItems: 'center', justifyContent: 'center',
  },
  menuLabel: { fontSize: 9, fontWeight: '700', color: '#0077B6', letterSpacing: 1.5 },
  menuDishName: { fontSize: 16, fontWeight: '800', color: '#1A1A2E', marginTop: 2 },
  menuReasoning: { color: '#64748B', fontSize: 12, lineHeight: 19 },

  pill: { borderRadius: 100, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1 },
  pillText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.4 },
  label: { fontSize: 9, fontWeight: '700', color: '#64748B', letterSpacing: 1.5, marginBottom: 8, marginTop: 4 },

  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FEE2E2',
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6,
  },
  logoutText: { color: '#ef4444', fontSize: 11, fontWeight: '600' },
  
  // Custom Styles for draft editing and selection
  pillContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
    marginBottom: 8,
  },
  selectablePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 100,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  selectablePillText: {
    fontSize: 11,
    color: '#334155',
  },
  draftRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8,
  },
  fieldLabel: {
    fontSize: 9,
    color: '#64748B',
    marginBottom: 4,
    fontWeight: '600',
  },
  draftInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    color: '#1A1A2E',
    fontSize: 12,
  },
  riskSelector: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    overflow: 'hidden',
    height: 30,
  },
  riskSelectorBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  riskSelectorText: {
    fontSize: 8,
    fontWeight: '700',
    color: '#64748B',
  },
  draftDeleteBtn: {
    padding: 6,
    marginBottom: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
