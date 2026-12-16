import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ProfileResponse } from '@fitzen/contracts';
import { readCacheEntry, toCacheEntry, type ProfileCacheEntry } from './profileCacheEntry';

const KEY = 'fitzen.profile.cache';

export async function loadCachedProfile(userId: string): Promise<ProfileCacheEntry | null> {
  try {
    return readCacheEntry(await AsyncStorage.getItem(KEY), userId);
  } catch {
    return null;
  }
}

export async function saveCachedProfile(userId: string, response: ProfileResponse) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(toCacheEntry(userId, response)));
  } catch {
    // best effort
  }
}

export async function clearCachedProfile() {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
