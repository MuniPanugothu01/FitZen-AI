import {
  MEAL_SLOTS,
  mealBudgets,
  type DayLogResponse,
  type FoodItem,
  type FoodKind,
  type LogEntry,
  type MealSlot,
  type PlanStatusResponse,
} from '@fitzen/contracts';

export type MealLogTab = 'recently' | 'liked' | 'history';
export type MealLogCategory = 'food' | 'meals' | 'recipe';
export type NutrientRow = { label: string; value: string; bold?: boolean };

export const CATEGORY_KIND: Record<MealLogCategory, FoodKind> = { food: 'food', meals: 'meal', recipe: 'recipe' };

/** Local calendar day, e.g. "2026-12-11" (the day the user sees, not UTC). */
export function localDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value);

/** The meal slot from route params; falls back to the title ("Snacks" -> snack), then dinner. */
export function slotFromParams(slot?: string | string[], meal?: string | string[]): MealSlot {
  for (const raw of [first(slot), first(meal)]) {
    const value = raw?.trim().toLowerCase().replace(/s$/, '');
    if (value && (MEAL_SLOTS as readonly string[]).includes(value)) return value as MealSlot;
  }
  return 'dinner';
}

export function dateFromParam(value?: string | string[]): string {
  const raw = first(value);
  return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : localDateKey(new Date());
}

export function mealTitle(slot: MealSlot, meal?: string | string[]): string {
  const raw = first(meal)?.trim();
  if (raw) return raw.charAt(0).toUpperCase() + raw.slice(1);
  return slot.charAt(0).toUpperCase() + slot.slice(1);
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

/** Card line: "1 cup (240 g) · 120 kcal". */
export function portionLabel(food: FoodItem, servings = 1): string {
  const count = servings === 1 ? '' : `${fmt(servings)} × `;
  return `${count}${food.servingLabel} · ${Math.round(food.kcal * servings)} kcal`;
}

/** Sheet line: "1.5 × 1 bowl (375 g / 450 Kcal)". */
export function portionDetail(food: FoodItem, servings: number): string {
  const count = servings === 1 ? '' : `${fmt(servings)} × `;
  return `${count}${food.servingLabel} (${Math.round(food.servingGrams * servings)} g / ${Math.round(food.kcal * servings)} Kcal)`;
}

/** Share of energy from each macro, summing to 100 (0s when the food has no macros). */
export function macroPercents(food: Pick<FoodItem, 'carbsG' | 'proteinG' | 'fatG'>) {
  const carbs = food.carbsG * 4;
  const protein = food.proteinG * 4;
  const fat = food.fatG * 9;
  const total = carbs + protein + fat;
  if (total <= 0) return { carbs: 0, protein: 0, fat: 0 };
  const c = Math.round((carbs / total) * 100);
  const p = Math.round((protein / total) * 100);
  return { carbs: c, protein: p, fat: Math.max(0, 100 - c - p) };
}

export function nutrientRows(food: FoodItem, servings: number): NutrientRow[] {
  const g = (n: number) => `${fmt(n * servings)} g`;
  const rows: NutrientRow[] = [{ label: 'Carbs', value: g(food.carbsG), bold: true }];
  if (food.fiberG != null) rows.push({ label: 'Fiber', value: g(food.fiberG) });
  if (food.sugarG != null) rows.push({ label: 'Sugar', value: g(food.sugarG) });
  rows.push({ label: 'Protein', value: g(food.proteinG), bold: true }, { label: 'Fat', value: g(food.fatG), bold: true });
  return rows;
}

/**
 * Today's AI plan meal for a slot as a loggable food. The plan gives the
 * meal and its calorie budget; macros follow the user's daily macro split.
 */
export function planMealFood(
  plan: PlanStatusResponse | null,
  slot: MealSlot,
  targets: { calories: number; carbsG: number; proteinG: number; fatG: number } | null,
): FoodItem | null {
  const ready = plan?.status === 'ready' ? plan.plan : null;
  const meal = ready?.nutrition?.meals.find((m) => m.slot === slot);
  const kcal = ready?.nutrition?.mealBudgets.find((b) => b.slot === slot)?.kcal;
  if (!meal || !kcal || !targets?.calories) return null;
  const share = kcal / targets.calories;
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const carbsG = round1(targets.carbsG * share);
  const proteinG = round1(targets.proteinG * share);
  const fatG = round1(targets.fatG * share);
  return {
    name: meal.title.slice(0, 80),
    kind: 'meal',
    source: 'plan',
    sourceId: null,
    brand: null,
    servingLabel: '1 plate',
    servingGrams: Math.min(3_000, Math.max(100, Math.round(kcal / 1.5))),
    kcal: Math.round(carbsG * 4 + proteinG * 4 + fatG * 9),
    carbsG,
    proteinG,
    fatG,
    fiberG: null,
    sugarG: null,
    imageUrl: null,
    ingredients: meal.keyIngredients.slice(0, 12),
    steps: [],
  };
}

type MacroTotals = { kcal: number; carbsG: number; proteinG: number; fatG: number };

export function slotEntries(day: DayLogResponse | null, slot: MealSlot): { entries: LogEntry[]; kcal: number; totals: MacroTotals } {
  const entries = day?.entries.filter((e) => e.slot === slot) ?? [];
  const sum = (pick: (e: LogEntry) => number) => Math.round(entries.reduce((s, e) => s + pick(e), 0) * 10) / 10;
  const kcal = Math.round(sum((e) => e.totals.kcal));
  return {
    entries,
    kcal,
    totals: { kcal, carbsG: sum((e) => e.totals.carbsG), proteinG: sum((e) => e.totals.proteinG), fatG: sum((e) => e.totals.fatG) },
  };
}

/** One meal's share of the daily targets, using the same split as the plan (e.g. breakfast 25%). */
export function slotTargets(
  targets: { calories: number; carbsG: number; proteinG: number; fatG: number } | null,
  slot: MealSlot,
): MacroTotals | null {
  if (!targets?.calories) return null;
  const kcal = mealBudgets(targets.calories).find((b) => b.slot === slot)?.kcal ?? 0;
  const share = kcal / targets.calories;
  return {
    kcal,
    carbsG: Math.round(targets.carbsG * share),
    proteinG: Math.round(targets.proteinG * share),
    fatG: Math.round(targets.fatG * share),
  };
}

/** Calories still open for a meal: its share of the daily target minus what is logged there. */
export function remainingForSlot(day: DayLogResponse | null, slot: MealSlot, dailyCalories: number | null): number | null {
  if (!dailyCalories) return null;
  const budget = mealBudgets(dailyCalories).find((b) => b.slot === slot)?.kcal ?? 0;
  return Math.max(0, budget - slotEntries(day, slot).kcal);
}

/** Stable identity for list rows and like state (mirrors the server's food key inputs). */
export function foodIdentity(food: FoodItem): string {
  return `${food.source}|${food.kind}|${food.sourceId ?? food.name.trim().toLowerCase()}|${food.servingGrams}`;
}
