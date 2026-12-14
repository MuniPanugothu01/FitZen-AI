import { z } from 'zod';
import { MealSlotSchema } from './ai';
import { IsoDateTimeSchema } from './common';

export const FOOD_KINDS = ['food', 'meal', 'recipe'] as const;
export const FoodKindSchema = z.enum(FOOD_KINDS);
export type FoodKind = z.infer<typeof FoodKindSchema>;

/** Where a food's numbers came from: Open Food Facts, an AI estimate, the AI plan, or typed by the user. */
export const FOOD_SOURCES = ['off', 'ai', 'plan', 'custom'] as const;
export const FoodSourceSchema = z.enum(FOOD_SOURCES);

export const HISTORY_PAGE_SIZE = 30;
export const RECENT_LIMIT = 20;

/** Local calendar day in the user's timezone, e.g. "2026-12-11". */
export const LogDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, 'Not a real date');

const grams = (max: number) => z.number().min(0).max(max).transform((n) => Math.round(n * 10) / 10);

export const NutrientsSchema = z.object({
  kcal: z.number().int().min(0).max(20_000),
  carbsG: grams(2_000),
  proteinG: grams(2_000),
  fatG: grams(2_000),
  fiberG: grams(500),
  sugarG: grams(1_000),
});
export type Nutrients = z.infer<typeof NutrientsSchema>;

/** One serving of a food, meal or recipe, with the nutrition for that serving. */
export const FoodItemSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  kind: FoodKindSchema,
  source: FoodSourceSchema,
  /** Barcode or provider id; absent for AI and custom foods. */
  sourceId: z.string().trim().max(64).nullable().default(null),
  brand: z.string().trim().max(60).nullable().default(null),
  servingLabel: z.string().trim().min(1).max(60),
  servingGrams: z.number().int().min(1).max(3_000),
  kcal: z.number().int().min(0).max(5_000),
  carbsG: grams(1_000),
  proteinG: grams(1_000),
  fatG: grams(1_000),
  fiberG: grams(300).nullable().default(null),
  sugarG: grams(500).nullable().default(null),
  imageUrl: z.url({ protocol: /^https$/ }).max(500).nullable().default(null),
  ingredients: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  steps: z.array(z.string().trim().min(1).max(200)).max(8).default([]),
});
export type FoodItem = z.output<typeof FoodItemSchema>;
export type FoodItemInput = z.input<typeof FoodItemSchema>;

/** `POST /v1/nutrition/entries` (requires Idempotency-Key). */
export const CreateLogEntrySchema = z.strictObject({
  date: LogDateSchema,
  slot: MealSlotSchema,
  servings: z.number().min(0.25).max(10).default(1),
  food: FoodItemSchema,
});
export type CreateLogEntry = z.input<typeof CreateLogEntrySchema>;

export const LogEntrySchema = z.object({
  id: z.string(),
  date: LogDateSchema,
  slot: MealSlotSchema,
  servings: z.number(),
  food: FoodItemSchema,
  /** Saved-food key of this food; use it to unlike. */
  foodKey: z.string(),
  /** Food nutrition multiplied by servings. */
  totals: NutrientsSchema,
  liked: z.boolean(),
  loggedAt: IsoDateTimeSchema,
});
export type LogEntry = z.infer<typeof LogEntrySchema>;

/** `GET /v1/nutrition/day?date=` */
export const DayLogResponseSchema = z.object({
  date: LogDateSchema,
  totals: NutrientsSchema,
  entries: z.array(LogEntrySchema),
});
export type DayLogResponse = z.infer<typeof DayLogResponseSchema>;

export const SavedFoodSchema = z.object({
  /** Stable per user and food; use it to unlike. */
  key: z.string(),
  food: FoodItemSchema,
  liked: z.boolean(),
  lastUsedAt: IsoDateTimeSchema.nullable(),
});
export type SavedFood = z.infer<typeof SavedFoodSchema>;

/** `GET /v1/nutrition/recent?kind=` and `GET /v1/nutrition/favorites?kind=` */
export const SavedFoodListResponseSchema = z.object({ foods: z.array(SavedFoodSchema) });
export type SavedFoodListResponse = z.infer<typeof SavedFoodListResponseSchema>;

/** `PUT /v1/nutrition/favorites` */
export const LikeFoodSchema = z.strictObject({ food: FoodItemSchema });

/** `GET /v1/nutrition/history?kind=&cursor=` */
export const HistoryResponseSchema = z.object({
  entries: z.array(LogEntrySchema),
  nextCursor: z.string().nullable(),
});
export type HistoryResponse = z.infer<typeof HistoryResponseSchema>;

/** `GET /v1/nutrition/foods/search?q=` */
export const FoodSearchQuerySchema = z.string().trim().min(2).max(80);
export const FoodSearchResponseSchema = z.object({ foods: z.array(FoodItemSchema) });
export type FoodSearchResponse = z.infer<typeof FoodSearchResponseSchema>;

export const entryPath = (entryId: string) => `/v1/nutrition/entries/${entryId}`;
export const favoritePath = (key: string) => `/v1/nutrition/favorites/${key}`;

/** `POST /v1/ai/food/estimate` — free text such as "2 idli with sambar". */
export const FoodEstimateRequestSchema = z.strictObject({
  text: z.string().trim().min(2).max(200),
  slot: MealSlotSchema.optional(),
});
export const FoodEstimateResponseSchema = z.object({
  items: z.array(FoodItemSchema).min(1).max(6),
  /** Short reminder that the numbers are estimates. */
  note: z.string(),
});
export type FoodEstimateResponse = z.infer<typeof FoodEstimateResponseSchema>;

/** `POST /v1/ai/food/suggest` — recipes that fit what is left for a meal. */
export const FoodSuggestRequestSchema = z.strictObject({
  slot: MealSlotSchema,
  /** `meal`: everyday dishes for this meal; `recipe`: dishes to cook with full steps. */
  kind: z.enum(['meal', 'recipe']).default('recipe'),
  /** Calories still available for this meal, from the app's day log. */
  remainingKcal: z.number().int().min(50).max(3_000).optional(),
  /** Names already shown, so "more ideas" returns different dishes. */
  exclude: z.array(z.string().trim().min(1).max(80)).max(15).default([]),
});
export const FoodSuggestResponseSchema = z.object({
  recipes: z.array(FoodItemSchema).min(1).max(3),
  note: z.string(),
});
export type FoodSuggestResponse = z.infer<typeof FoodSuggestResponseSchema>;
