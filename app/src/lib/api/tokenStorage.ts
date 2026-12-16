import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { PublicUser } from '@fitzen/contracts';

type SecureStoreModule = typeof import('expo-secure-store');

export type StoredSession = {
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: PublicUser;
};

const SESSION_KEY = 'fitzen.auth.session';
let secureStore: SecureStoreModule | null | undefined;
let memorySession: StoredSession | null = null;

/**
 * expo-secure-store needs a development build that includes its native
 * module. Older dev clients and web fall back to memory only (the user signs
 * in again after a restart) — refresh tokens never go to AsyncStorage.
 */
function getSecureStore(): SecureStoreModule | null {
  if (secureStore !== undefined) return secureStore;
  if (Platform.OS === 'web') {
    secureStore = null;
    return secureStore;
  }
  // Requiring the JS package without its native module throws during module
  // init (and Metro reports it even when caught), so probe the binary first.
  if (!requireOptionalNativeModule('ExpoSecureStore')) {
    secureStore = null;
    if (__DEV__) {
      console.warn('[auth] expo-secure-store is not in this build; sessions will not survive an app restart. Rebuild the dev client.');
    }
    return secureStore;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    secureStore = require('expo-secure-store') as SecureStoreModule;
  } catch {
    secureStore = null;
  }
  return secureStore;
}

export function isPersistentSessionAvailable() {
  return getSecureStore() !== null;
}

export async function loadStoredSession(): Promise<StoredSession | null> {
  const store = getSecureStore();
  if (!store) return memorySession;
  try {
    const raw = await store.getItemAsync(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export async function saveStoredSession(session: StoredSession) {
  memorySession = session;
  const store = getSecureStore();
  if (!store) return;
  try {
    await store.setItemAsync(SESSION_KEY, JSON.stringify(session), {
      keychainAccessible: store.AFTER_FIRST_UNLOCK,
    });
  } catch {
    // Memory copy keeps the current run signed in.
  }
}

export async function clearStoredSession() {
  memorySession = null;
  const store = getSecureStore();
  if (!store) return;
  try {
    await store.deleteItemAsync(SESSION_KEY);
  } catch {
    // ignore
  }
}
