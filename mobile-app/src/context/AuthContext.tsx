import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { storage, DEFAULT_API_URL } from '../api';

const ROLE_STORAGE = 'nutrisafe_role';
const USER_STORAGE = 'nutrisafe_user';

export type UserRole = 'admin' | 'kitchen' | 'courier';

export interface UserDetails {
  id: number;
  name: string;
  email: string;
  role: string;
}

const ROLE_ROUTES: Record<UserRole, string> = {
  admin: '/(tabs)/dispatch',
  kitchen: '/(tabs)/inventory',
  courier: '/(tabs)/courier',
};

interface AuthContextType {
  apiKey: string;
  apiUrl: string;
  tenantName: string;
  activeFeatures: string[];
  brandingConfig: any;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  role: UserRole;
  user: UserDetails | null;
  redirectRoute: string;
  login: (key: string, url: string, user?: UserDetails) => Promise<boolean>;
  logout: () => Promise<void>;
  setRole: (role: UserRole) => Promise<void>;
  setUser: (user: UserDetails | null) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [apiKey, setApiKey] = useState('');
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
  const [tenantName, setTenantName] = useState('');
  const [activeFeatures, setActiveFeatures] = useState<string[]>([]);
  const [brandingConfig, setBrandingConfig] = useState<any>({});
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [role, setRoleState] = useState<UserRole>('admin');
  const [user, setUserState] = useState<UserDetails | null>(null);

  const redirectRoute = ROLE_ROUTES[role];

  const setRole = async (newRole: UserRole) => {
    setRoleState(newRole);
    await AsyncStorage.setItem(ROLE_STORAGE, newRole);
  };

  const setUser = async (newUser: UserDetails | null) => {
    setUserState(newUser);
    if (newUser) {
      await AsyncStorage.setItem(USER_STORAGE, JSON.stringify(newUser));
    } else {
      await AsyncStorage.removeItem(USER_STORAGE);
    }
  };

  useEffect(() => {
    (async () => {
      const storedKey = await storage.getApiKey();
      const storedUrl = await storage.getApiUrl();
      const storedRole = await AsyncStorage.getItem(ROLE_STORAGE);
      const storedUser = await AsyncStorage.getItem(USER_STORAGE);
      if (storedRole === 'admin' || storedRole === 'kitchen' || storedRole === 'courier') {
        setRoleState(storedRole);
      }
      if (storedUser) {
        try {
          setUserState(JSON.parse(storedUser));
        } catch (_) {}
      }
      if (storedKey && storedUrl) {
        setApiKey(storedKey);
        setApiUrl(storedUrl);
        await verifyKey(storedKey, storedUrl);
      }
      setIsLoading(false);
    })();
  }, []);

  const verifyKey = async (key: string, url: string) => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const res = await fetch(`${url}/api/tenant/config`, {
        headers: { 'X-API-Key': key },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) throw new Error('Invalid API key');
      const data = await res.json();
      setTenantName(data.tenant_name || '');
      setActiveFeatures(data.active_features || []);
      setBrandingConfig(data.branding_config || {});
      setIsAuthenticated(true);
      setError(null);
      return true;
    } catch (e: any) {
      setIsAuthenticated(false);
      return false;
    }
  };

  const login = async (key: string, url: string, userDetails?: UserDetails) => {
    setIsLoading(true);
    setError(null);
    const ok = await verifyKey(key, url);
    if (ok) {
      await storage.setApiKey(key);
      await storage.setApiUrl(url);
      setApiKey(key);
      setApiUrl(url);
      if (userDetails) {
        await setUser(userDetails);
      }
    } else {
      setError('API Key verification failed');
    }
    setIsLoading(false);
    return ok;
  };

  const logout = async () => {
    await storage.clear();
    await AsyncStorage.removeItem(ROLE_STORAGE);
    await AsyncStorage.removeItem(USER_STORAGE);
    setApiKey('');
    setIsAuthenticated(false);
    setTenantName('');
    setActiveFeatures([]);
    setUserState(null);
  };

  return (
    <AuthContext.Provider value={{
      apiKey, apiUrl, tenantName, activeFeatures, brandingConfig,
      isAuthenticated, isLoading, error, role, user, redirectRoute, login, logout, setRole, setUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
