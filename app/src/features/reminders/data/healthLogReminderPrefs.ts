import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'fitzen.reminders.health_log';

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export type Weekday = (typeof WEEKDAYS)[number];
export type HealthLogFrequency = 'weekly' | 'monthly';

export type HealthLogReminderConfig = {
  enabled: boolean;
  frequency: HealthLogFrequency;
  weekday: Weekday;
  /** 1–31 */
  monthDay: number;
};

export const DEFAULT_HEALTH_LOG_REMINDER: HealthLogReminderConfig = {
  enabled: true,
  frequency: 'monthly',
  weekday: 'Sunday',
  monthDay: 25,
};

export function ordinalDay(day: number): string {
  const j = day % 10;
  const k = day % 100;
  if (k >= 11 && k <= 13) return `${day}th`;
  if (j === 1) return `${day}st`;
  if (j === 2) return `${day}nd`;
  if (j === 3) return `${day}rd`;
  return `${day}th`;
}

export function formatHealthLogDetail(config: HealthLogReminderConfig): string {
  if (config.frequency === 'weekly') {
    return `Every week on ${config.weekday}`;
  }
  return `Every month on ${ordinalDay(config.monthDay)}`;
}

export async function getHealthLogReminderConfig(): Promise<HealthLogReminderConfig> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return { ...DEFAULT_HEALTH_LOG_REMINDER };
  try {
    const parsed = JSON.parse(raw) as Partial<HealthLogReminderConfig>;
    return {
      enabled: parsed.enabled ?? DEFAULT_HEALTH_LOG_REMINDER.enabled,
      frequency: parsed.frequency === 'weekly' ? 'weekly' : 'monthly',
      weekday: WEEKDAYS.includes(parsed.weekday as Weekday)
        ? (parsed.weekday as Weekday)
        : DEFAULT_HEALTH_LOG_REMINDER.weekday,
      monthDay:
        typeof parsed.monthDay === 'number' && parsed.monthDay >= 1 && parsed.monthDay <= 31
          ? parsed.monthDay
          : DEFAULT_HEALTH_LOG_REMINDER.monthDay,
    };
  } catch {
    return { ...DEFAULT_HEALTH_LOG_REMINDER };
  }
}

export async function setHealthLogReminderConfig(
  config: HealthLogReminderConfig,
): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(config));
}
