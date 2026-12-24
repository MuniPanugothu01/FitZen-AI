import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_ACTIVE_IDS,
  type ReminderId,
} from '@/src/features/reminders/data/remindersCatalog';

const ENABLED_KEY = 'fitzen.reminders.enabled';
const ACTIVE_KEY = 'fitzen.reminders.active';

/** Local preference for workout / health reminders. */
export async function getRemindersEnabled(): Promise<boolean> {
  const value = await AsyncStorage.getItem(ENABLED_KEY);
  return value === '1';
}

export async function setRemindersEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(ENABLED_KEY, enabled ? '1' : '0');
  if (enabled) {
    const existing = await AsyncStorage.getItem(ACTIVE_KEY);
    if (!existing) {
      await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(DEFAULT_ACTIVE_IDS));
    }
  }
}

/** Insert health_log right after workout when upgrading older saved lists. */
function ensureHealthLogAfterWorkout(ids: ReminderId[]): ReminderId[] {
  if (ids.includes('health_log')) return ids;
  const next = [...ids];
  const workoutIdx = next.indexOf('workout');
  const insertAt = workoutIdx >= 0 ? workoutIdx + 1 : Math.min(2, next.length);
  next.splice(insertAt, 0, 'health_log');
  return next;
}

export async function getActiveReminderIds(): Promise<ReminderId[]> {
  const raw = await AsyncStorage.getItem(ACTIVE_KEY);
  if (!raw) return [...DEFAULT_ACTIVE_IDS];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [...DEFAULT_ACTIVE_IDS];
    const ids = parsed.filter((id): id is ReminderId => typeof id === 'string');
    const migrated = ensureHealthLogAfterWorkout(ids);
    if (migrated.length !== ids.length || migrated.some((id, i) => id !== ids[i])) {
      await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(migrated));
    }
    return migrated;
  } catch {
    return [...DEFAULT_ACTIVE_IDS];
  }
}

export async function setActiveReminderIds(ids: ReminderId[]): Promise<void> {
  await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(ids));
}
