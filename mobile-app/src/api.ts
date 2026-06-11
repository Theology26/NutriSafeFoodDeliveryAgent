import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';

const API_KEY_STORAGE = 'nutrisafe_api_key';
const API_URL_STORAGE = 'nutrisafe_api_url';

const GOLANG_API_PORT = '8080';

// Derive the host machine's current LAN IP from the Expo/Metro dev server URI.
// Expo always advertises the IP it's actually reachable on, so this stays correct
// automatically when the dev machine switches Wi-Fi networks — no manual IP edits needed.
function getDevServerHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost;

  if (!hostUri) return null;
  return hostUri.split(':')[0] || null;
}

const devHost = getDevServerHost();

export const DEFAULT_API_URL = devHost
  ? `http://${devHost}:${GOLANG_API_PORT}`
  : 'http://localhost:8080'; // fallback for web/production builds

export const storage = {
  getApiKey: () => AsyncStorage.getItem(API_KEY_STORAGE),
  setApiKey: (key: string) => AsyncStorage.setItem(API_KEY_STORAGE, key),
  getApiUrl: () => AsyncStorage.getItem(API_URL_STORAGE),
  setApiUrl: (url: string) => AsyncStorage.setItem(API_URL_STORAGE, url),
  clear: () => AsyncStorage.multiRemove([API_KEY_STORAGE, API_URL_STORAGE]),
};

export const createApiClient = (baseURL: string, apiKey: string) =>
  axios.create({
    baseURL,
    timeout: 30000,
    headers: { 'X-API-Key': apiKey, 'Content-Type': 'application/json' },
  });
