/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FoodItemSchema, MEAL_SLOTS, PlanStatusResponseSchema, type DayLogResponse } from '@fitzen/contracts';
import {
  dateFromParam,
  localDateKey,
  macroPercents,
  mealTitle,
  nutrientRows,
  planMealFood,
  portionDetail,
  portionLabel,
  remainingForSlot,
  slotEntries,
  slotFromParams,
  slotTargets,
} from '../../src/features/meal-log/utils/mealLogViewModel';

const idli = FoodItemSchema.parse({
  name: 'Idli',
  kind: 'food',
  source: 'ai',
  servingLabel: '2 pieces',
  servingGrams: 80,
  kcal: 141,
  carbsG: 30,
  proteinG: 4,
  fatG: 0.5,
  fiberG: 1.5,
});

const entry = (slot: 'breakfast' | 'lunch', kcal: number) => ({
  id: `${slot}-${kcal}`,
  date: '2026-12-11',
  slot,
  servings: 1,
  food: idli,
  foodKey: 'abc',
  totals: { kcal, carbsG: 0, proteinG: 0, fatG: 0, fiberG: 0, sugarG: 0 },
  liked: false,
  loggedAt: '2026-12-11T08:00:00.000Z',
});

describe('meal log params', () => {
  it('reads the slot from params, falling back to the title', () => {
    assert.equal(slotFromParams('lunch', 'Breakfast'), 'lunch');
    assert.equal(slotFromParams(undefined, 'Snacks'), 'snack');
    assert.equal(slotFromParams(undefined, 'Breakfast'), 'breakfast');
    assert.equal(slotFromParams('nope', undefined), 'dinner');
    assert.equal(mealTitle('snack', undefined), 'Snack');
    assert.equal(mealTitle('lunch', 'lunch'), 'Lunch');
  });

  it('uses the local calendar day and rejects malformed dates', () => {
    assert.equal(localDateKey(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
    assert.equal(dateFromParam('2026-12-01'), '2026-12-01');
    assert.equal(dateFromParam('12/01/2026'), localDateKey(new Date()));
  });
});

describe('food formatting', () => {
  it('describes portions with servings and calories', () => {
    assert.equal(portionLabel(idli), '2 pieces · 141 kcal');
    assert.equal(portionLabel(idli, 2), '2 × 2 pieces · 282 kcal');
    assert.equal(portionDetail(idli, 1.5), '1.5 × 2 pieces (120 g / 212 Kcal)');
  });

  it('splits energy across macros to 100% and scales nutrient rows', () => {
    const p = macroPercents(idli);
    assert.equal(p.carbs + p.protein + p.fat, 100);
    assert.deepEqual(p, { carbs: 85, protein: 11, fat: 4 });
    assert.deepEqual(macroPercents({ carbsG: 0, proteinG: 0, fatG: 0 }), { carbs: 0, protein: 0, fat: 0 });
    const rows = nutrientRows(idli, 2);
    assert.deepEqual(rows.map((r) => r.label), ['Carbs', 'Fiber', 'Protein', 'Fat']);
    assert.equal(rows[0]!.value, '60 g');
  });
});

describe('day log math', () => {
  const day: DayLogResponse = {
    date: '2026-12-11',
    totals: { kcal: 500, carbsG: 0, proteinG: 0, fatG: 0, fiberG: 0, sugarG: 0 },
    entries: [entry('breakfast', 300), entry('breakfast', 100), entry('lunch', 100)],
  };

  it('sums a slot and what is left of its budget', () => {
    assert.deepEqual(slotEntries(day, 'breakfast').kcal, 400);
    assert.equal(slotEntries(null, 'lunch').entries.length, 0);
    // 2000 kcal -> breakfast budget 500 (25%).
    assert.equal(remainingForSlot(day, 'breakfast', 2000), 100);
    assert.equal(remainingForSlot(day, 'breakfast', null), null);
  });

  it('gives each meal its own share of the daily targets', () => {
    const targets = { calories: 2000, carbsG: 250, proteinG: 120, fatG: 60 };
    assert.deepEqual(slotTargets(targets, 'breakfast'), { kcal: 500, carbsG: 63, proteinG: 30, fatG: 15 });
    const all = MEAL_SLOTS.map((s) => slotTargets(targets, s)!.kcal);
    assert.equal(all.reduce((a, b) => a + b, 0), 2000);
    assert.equal(slotTargets(null, 'lunch'), null);
    assert.equal(slotEntries(day, 'lunch').totals.kcal, 100);
  });

  it('turns the ready plan meal into a loggable food sized to its budget', () => {
    const plan = PlanStatusResponseSchema.parse({
      status: 'ready',
      profileVersion: 1,
      updatedAt: '2026-12-11T08:00:00.000Z',
      provider: 'groq',
      message: null,
      canRegenerate: true,
      plan: {
        notices: [],
        imageStatus: 'ready',
        mealImages: [],
        nutrition: {
          summary: 'x',
          meals: [
            { slot: 'breakfast', title: 'Berry Oat Bowl', description: 'Oats.', keyIngredients: ['oats', 'berries'] },
            { slot: 'lunch', title: 'L', description: 'L.', keyIngredients: ['a'] },
            { slot: 'dinner', title: 'D', description: 'D.', keyIngredients: ['a'] },
            { slot: 'snack', title: 'S', description: 'S.', keyIngredients: ['a'] },
          ],
          tips: [],
          mealBudgets: [
            { slot: 'breakfast', kcal: 500 },
            { slot: 'lunch', kcal: 700 },
            { slot: 'dinner', kcal: 600 },
            { slot: 'snack', kcal: 200 },
          ],
          dailyCalories: 2000,
          splitVersion: 'meal-split-v1',
        },
        workout: null,
      },
    });
    const food = planMealFood(plan, 'breakfast', { calories: 2000, carbsG: 250, proteinG: 100, fatG: 67 })!;
    assert.equal(food.source, 'plan');
    assert.equal(food.name, 'Berry Oat Bowl');
    assert.deepEqual([food.carbsG, food.proteinG, food.fatG], [62.5, 25, 16.8]);
    assert.ok(Math.abs(food.kcal - 500) <= 5);
    assert.ok(FoodItemSchema.safeParse(food).success);
    assert.equal(planMealFood(plan, 'breakfast', null), null);
  });
});
