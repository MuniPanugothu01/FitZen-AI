import AsyncStorage from '@react-native-async-storage/async-storage';

export type TimedReminderKind = 'walk' | 'workout';

export type TimedReminderConfig = {
  enabled: boolean;
  dailyRemind: boolean;
  /** 0–23 */
  hour24: number;
  /** 0–59 */
  minute: number;
};

const KEYS: Record<TimedReminderKind, string> = {
  walk: 'fitzen.reminders.walk',
  workout: 'fitzen.reminders.workout',
};

const DEFAULTS: Record<TimedReminderKind, TimedReminderConfig> = {
  walk: { enabled: true, dailyRemind: true, hour24: 19, minute: 0 },
  workout: { enabled: true, dailyRemind: true, hour24: 19, minute: 30 },
};

export function formatReminderTime(hour24: number, minute: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
}

export function defaultTimedReminder(kind: TimedReminderKind): TimedReminderConfig {
  return { ...DEFAULTS[kind] };
}

export async function getTimedReminderConfig(
  kind: TimedReminderKind,
): Promise<TimedReminderConfig> {
  const fallback = DEFAULTS[kind];
  const raw = await AsyncStorage.getItem(KEYS[kind]);
  if (!raw) return { ...fallback };
  try {
    const parsed = JSON.parse(raw) as Partial<TimedReminderConfig>;
    return {
      enabled: parsed.enabled ?? fallback.enabled,
      dailyRemind: parsed.dailyRemind ?? fallback.dailyRemind,
      hour24: typeof parsed.hour24 === 'number' ? parsed.hour24 : fallback.hour24,
      minute: typeof parsed.minute === 'number' ? parsed.minute : fallback.minute,
    };
  } catch {
    return { ...fallback };
  }
}

export async function setTimedReminderConfig(
  kind: TimedReminderKind,
  config: TimedReminderConfig,
): Promise<void> {
  await AsyncStorage.setItem(KEYS[kind], JSON.stringify(config));
}
