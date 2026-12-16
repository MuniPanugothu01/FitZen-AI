import { useCallback, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CustomMealEntry } from '@/src/features/nutrition/data/mealsTimelineSeed';

const STORAGE_KEY = 'fitzen.customMeals.v1';

/** Shared across screens so the scanner and Meals timeline stay in sync. */
let meals: CustomMealEntry[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      if (!raw) return;
      const stored = JSON.parse(raw) as CustomMealEntry[];
      const ids = new Set(meals.map((m) => m.id));
      meals = [...stored.filter((m) => !ids.has(m.id)), ...meals];
      emit();
    })
    .catch(() => {});
}

function commit(next: CustomMealEntry[]) {
  meals = next;
  emit();
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}

function subscribe(listener: () => void) {
  ensureLoaded();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => meals;

export function upsertCustomMeal(entry: CustomMealEntry) {
  const exists = meals.some((m) => m.id === entry.id);
  commit(
    exists
      ? meals.map((m) => (m.id === entry.id ? entry : m))
      : [...meals, entry],
  );
}

export function newCustomMealId(prefix = 'custom') {
  return `${prefix}-${Date.now()}`;
}

export async function reloadCustomMeals() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    meals = raw ? (JSON.parse(raw) as CustomMealEntry[]) : [];
    loaded = true;
    emit();
  } catch {
    // Keep the in-memory list if storage is unavailable.
  }
}

export function removeCustomMeal(id: string) {
  commit(meals.filter((m) => m.id !== id));
}

/** User-added meals, persisted on device across launches. */
export function useCustomMeals() {
  const current = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const upsert = useCallback(
    (entry: CustomMealEntry) => upsertCustomMeal(entry),
    [],
  );
  const remove = useCallback((id: string) => removeCustomMeal(id), []);
  return { meals: current, upsert, remove };
}
