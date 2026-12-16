import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'fitzen.onboarding.completedUser';

/**
 * Remembers which user the server confirmed as onboarded, so an offline cold
 * start can still open the dashboard. Only written after server success.
 */
export async function markOnboardingCompleted(userId: string) {
  try {
    await AsyncStorage.setItem(KEY, userId);
  } catch {
    // best effort
  }
}

export async function isOnboardingCompletedLocally(userId: string) {
  try {
    return (await AsyncStorage.getItem(KEY)) === userId;
  } catch {
    return false;
  }
}

export async function clearOnboardingCompleted() {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
