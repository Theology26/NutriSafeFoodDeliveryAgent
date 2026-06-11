import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, UserRole } from '../src/context/AuthContext';
import { DEFAULT_API_URL } from '../src/api';

const ROLE_ROUTES: Record<UserRole, string> = {
  admin: '/(tabs)/dispatch',
  kitchen: '/(tabs)/inventory',
  courier: '/(tabs)/courier',
};

export default function LoginScreen() {
  const { login, isLoading, setRole: persistRole } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const busy = isLoading || loading;

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');

      const ok = await login(data.api_key, apiUrl, data.user);
      if (ok) {
        const serverRole: UserRole =
          (data.user?.role === 'admin' || data.user?.role === 'kitchen' || data.user?.role === 'courier')
            ? data.user.role
            : 'admin';
        await persistRole(serverRole);
        router.replace(ROLE_ROUTES[serverRole] as any);
      } else {
        setError('API Key verification failed');
      }
    } catch (e: any) {
      setError(e.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={s.kav}
      >
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={s.logoWrap}>
            <View style={s.logoBox}>
              <Ionicons name="navigate" size={32} color="#fff" />
            </View>
            <Text style={s.logoTitle}>NutriSafe</Text>
            <Text style={s.logoSub}>MBG Smart Logistics Platform</Text>
          </View>

          <View style={s.card}>
            <Text style={s.label}>EMAIL</Text>
            <TextInput
              style={s.input}
              value={email}
              onChangeText={setEmail}
              placeholder="admin@nutrisafe.com"
              placeholderTextColor="#CBD5E1"
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
            />

            <Text style={s.label}>PASSWORD</Text>
            <View style={s.inputRow}>
              <TextInput
                style={[s.input, { flex: 1, marginBottom: 0, borderWidth: 0 }]}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPass}
                placeholder="••••••••"
                placeholderTextColor="#CBD5E1"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity onPress={() => setShowPass(!showPass)} style={s.eyeBtn}>
                <Ionicons name={showPass ? 'eye-off' : 'eye'} size={18} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={() => setShowAdvanced(!showAdvanced)} style={s.advToggle}>
              <Ionicons name={showAdvanced ? 'chevron-up' : 'chevron-down'} size={14} color="#64748B" />
              <Text style={s.advLabel}>Server Configuration</Text>
            </TouchableOpacity>

            {showAdvanced && (
              <View style={{ marginBottom: 12 }}>
                <Text style={s.label}>GO API BASE URL</Text>
                <TextInput
                  style={s.input}
                  value={apiUrl}
                  onChangeText={setApiUrl}
                  placeholder="http://192.168.x.x:8080"
                  placeholderTextColor="#CBD5E1"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
              </View>
            )}

            {!!error && (
              <View style={s.errorBox}>
                <Ionicons name="warning" size={14} color="#EF4444" />
                <Text style={s.errorText}>{error}</Text>
              </View>
            )}

            <TouchableOpacity
              onPress={handleLogin}
              disabled={busy || !email.trim() || !password.trim()}
              style={[s.btn, (busy || !email.trim() || !password.trim()) && s.btnDisabled]}
              activeOpacity={0.8}
            >
              {busy ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={s.btnText}>Sign In →</Text>
              )}
            </TouchableOpacity>

            <Text style={s.hint}>
              Role ditentukan otomatis dari akun email Anda
            </Text>
          </View>

          <Text style={s.footer}>Go · Laravel · Python A2C · NVIDIA NIM</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAFAF5' },
  kav: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingVertical: 48 },

  logoWrap: { alignItems: 'center', marginBottom: 32 },
  logoBox: {
    width: 64, height: 64, borderRadius: 18, marginBottom: 14,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#0077B6',
    shadowColor: '#0077B6', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 16,
    elevation: 10,
  },
  logoTitle: { fontSize: 30, fontWeight: '900', color: '#1A1A2E', letterSpacing: -1 },
  logoSub: { fontSize: 13, color: '#64748B', marginTop: 4, fontWeight: '500' },

  card: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: '#E2E8F0',
    padding: 24,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 12,
    elevation: 3,
  },

  label: { fontSize: 9, fontWeight: '700', color: '#64748B', letterSpacing: 1.5, marginBottom: 8, marginTop: 4 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: '#E2E8F0',
    borderRadius: 12, marginBottom: 16, paddingRight: 12,
  },
  input: {
    backgroundColor: '#FFFFFF', color: '#1A1A2E',
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  eyeBtn: { padding: 4 },

  advToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  advLabel: { fontSize: 11, color: '#64748B', fontWeight: '600' },

  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA',
    borderRadius: 10, padding: 10, marginBottom: 16,
  },
  errorText: { color: '#EF4444', fontSize: 12, flex: 1 },

  btn: {
    backgroundColor: '#0077B6', borderRadius: 14,
    paddingVertical: 14, alignItems: 'center',
    shadowColor: '#0077B6', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12,
    elevation: 8,
  },
  btnDisabled: { opacity: 0.4, shadowOpacity: 0 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  hint: {
    textAlign: 'center', color: '#94A3B8', fontSize: 11, marginTop: 12, fontStyle: 'italic',
  },

  footer: { textAlign: 'center', color: '#CBD5E1', fontSize: 10, marginTop: 24, fontWeight: '500' },
});
