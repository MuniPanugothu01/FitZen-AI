import {
  DayLogResponseSchema,
  FoodEstimateResponseSchema,
  FoodSearchResponseSchema,
  FoodSuggestResponseSchema,
  HistoryResponseSchema,
  IDEMPOTENCY_KEY_HEADER,
  LogEntrySchema,
  ROUTES,
  SavedFoodListResponseSchema,
  SavedFoodSchema,
  entryPath,
  favoritePath,
  type CreateLogEntry,
  type FoodItem,
  type FoodKind,
  type MealSlot,
} from '@fitzen/contracts';
import type { ImageSource } from 'expo-image';
import { apiRequest } from './client';
import { getApiBaseUrl } from './config';

/** Matches the gateway's allowance for live AI calls, which may wait out a provider rate limit. */
const AI_TIMEOUT_MS = 32_000;

const withQuery = (path: string, query: Record<string, string | null | undefined>) => {
  const params = Object.entries(query)
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return params ? `${path}?${params}` : path;
};

export const nutritionApi = {
  day: async (date: string) =>
    DayLogResponseSchema.parse(await apiRequest(withQuery(ROUTES.nutrition.day, { date }), { auth: true })),

  /** Safe to retry with the same key: the server returns the first entry. */
  addEntry: async (entry: CreateLogEntry, idempotencyKey: string) =>
    LogEntrySchema.parse(
      await apiRequest(ROUTES.nutrition.entries, {
        method: 'POST',
        body: entry,
        auth: true,
        headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey },
      }),
    ),

  deleteEntry: (entryId: string) => apiRequest<void>(entryPath(entryId), { method: 'DELETE', auth: true }),

  recent: async (kind: FoodKind) =>
    SavedFoodListResponseSchema.parse(await apiRequest(withQuery(ROUTES.nutrition.recent, { kind }), { auth: true })),

  favorites: async (kind: FoodKind) =>
    SavedFoodListResponseSchema.parse(await apiRequest(withQuery(ROUTES.nutrition.favorites, { kind }), { auth: true })),

  history: async (kind: FoodKind, cursor?: string | null) =>
    HistoryResponseSchema.parse(await apiRequest(withQuery(ROUTES.nutrition.history, { kind, cursor }), { auth: true })),

  like: async (food: FoodItem) =>
    SavedFoodSchema.parse(await apiRequest(ROUTES.nutrition.favorites, { method: 'PUT', body: { food }, auth: true })),

  unlike: (key: string) => apiRequest<void>(favoritePath(key), { method: 'DELETE', auth: true }),

  searchFoods: async (q: string) =>
    FoodSearchResponseSchema.parse(await apiRequest(withQuery(ROUTES.nutrition.foodSearch, { q }), { auth: true })),

  /** AI agent: free text such as "2 idli with sambar" to foods with nutrition. */
  estimate: async (text: string, slot?: MealSlot) =>
    FoodEstimateResponseSchema.parse(
      await apiRequest(ROUTES.ai.foodEstimate, { method: 'POST', body: { text, slot }, auth: true, timeoutMs: AI_TIMEOUT_MS }),
    ),

  /** AI agent: meals or recipes that fit the calories left for a meal, within the profile's diet and allergies. */
  suggest: async (slot: MealSlot, kind: 'meal' | 'recipe', remainingKcal?: number, exclude: string[] = []) =>
    FoodSuggestResponseSchema.parse(
      await apiRequest(ROUTES.ai.foodSuggest, {
        method: 'POST',
        body: { slot, kind, remainingKcal, exclude: exclude.slice(-15) },
        auth: true,
        timeoutMs: AI_TIMEOUT_MS,
      }),
    ),

  /** Shared photo for a food without one; 404 (shown as the fallback image) when none is found. */
  foodPhotoSource: (name: string, accessToken: string): ImageSource => ({
    uri: `${getApiBaseUrl()}${ROUTES.ai.foodPhoto}?name=${encodeURIComponent(name.slice(0, 80))}`,
    headers: { Authorization: `Bearer ${accessToken}` },
    cacheKey: `food-photo:${name.trim().toLowerCase()}`,
  }),
};
