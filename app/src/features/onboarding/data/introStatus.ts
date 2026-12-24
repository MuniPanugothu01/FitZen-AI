import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'fitzen.intro.completed';

/** Remembers that the three demo screens were finished or skipped on this device. */
export async function markIntroCompleted() {
  try {
    await AsyncStorage.setItem(KEY, '1');
  } catch {
    // best effort
  }
}
