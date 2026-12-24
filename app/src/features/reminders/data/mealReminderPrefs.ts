import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatReminderTime } from '@/src/features/reminders/data/timedReminderPrefs';
import {
  WEEKDAYS,
  type Weekday,
} from '@/src/features/reminders/data/healthLogReminderPrefs';

const KEY = 'fitzen.reminders.meal';

export type MealSlotId =
  | 'breakfast'
  | 'morning_snack'
  | 'lunch'
  | 'evening_snack'
  | 'dinner';

export type MealSlot = {
  id: MealSlotId;
  label: string;
  enabled: boolean;
  hour24: number;
  minute: number;
};

export type MealExtraFrequency = 'none' | 'daily' | 'weekly';

export type MealReminderConfig = {
  enabled: boolean;
  meals: MealSlot[];
  extra: MealExtraFrequency;
  dailyHour24: number;
  dailyMinute: number;
  weekday: Weekday;
};

export const DEFAULT_MEAL_REMINDER: MealReminderConfig = {
  enabled: true,
  meals: [
    { id: 'breakfast', label: 'Breakfast', enabled: true, hour24: 9, minute: 40 },
    { id: 'morning_snack', label: 'Morning Snack', enabled: false, hour24: 11, minute: 30 },
    { id: 'lunch', label: 'Lunch', enabled: true, hour24: 13, minute: 40 },
    { id: 'evening_snack', label: 'Evening Snack', enabled: false, hour24: 18, minute: 0 },
    { id: 'dinner', label: 'Dinner', enabled: true, hour24: 21, minute: 40 },
  ],
  extra: 'none',
  dailyHour24: 21,
  dailyMinute: 30,
  weekday: 'Sunday',
};

export function formatMealReminderDetail(config: MealReminderConfig): string {
  const count = config.meals.filter((m) => m.enabled).length;
  if (count <= 0) {
    if (config.extra === 'daily') {
      return `Once at ${formatReminderTime(config.dailyHour24, config.dailyMinute)}`;
    }
    if (config.extra === 'weekly') return `Every week on ${config.weekday}`;
    return 'No meals selected';
  }
  if (count === 1) return '1 Meal';
  return `${count} Meals, at different times`;
}

export async function getMealReminderConfig(): Promise<MealReminderConfig> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return structuredClone(DEFAULT_MEAL_REMINDER);
  try {
    const parsed = JSON.parse(raw) as Partial<MealReminderConfig>;
    const defaults = DEFAULT_MEAL_REMINDER;
    const meals =
      Array.isArray(parsed.meals) && parsed.meals.length === defaults.meals.length
        ? parsed.meals.map((m, i) => ({
            ...defaults.meals[i],
            ...m,
            id: defaults.meals[i].id,
            label: defaults.meals[i].label,
          }))
        : defaults.meals.map((m) => ({ ...m }));
    return {
      enabled: parsed.enabled ?? defaults.enabled,
      meals,
      extra:
        parsed.extra === 'daily' || parsed.extra === 'weekly' ? parsed.extra : 'none',
      dailyHour24:
        typeof parsed.dailyHour24 === 'number' ? parsed.dailyHour24 : defaults.dailyHour24,
      dailyMinute:
        typeof parsed.dailyMinute === 'number' ? parsed.dailyMinute : defaults.dailyMinute,
      weekday: WEEKDAYS.includes(parsed.weekday as Weekday)
        ? (parsed.weekday as Weekday)
        : defaults.weekday,
    };
  } catch {
    return structuredClone(DEFAULT_MEAL_REMINDER);
  }
}

export async function setMealReminderConfig(config: MealReminderConfig): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(config));
}
