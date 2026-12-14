import { describe, expect, it } from 'vitest';
import {
  ALLERGIES,
  DIETS,
  INJURIES,
  NutritionAgentOutputSchema,
  WORKOUT_LOCATIONS,
  WorkoutAgentOutputSchema,
  type NutritionAgentOutput,
  type WorkoutAgentOutput,
} from '@fitzen/contracts';
import { toStrictJsonSchema } from '../src/agents/jsonSchema';
import { nutritionAgent, nutritionInput } from '../src/agents/nutritionAgent';
import { workoutAgent, workoutInput } from '../src/agents/workoutAgent';
import { mealBudgets, sessionsPerWeek } from '../src/planMath';
import { MockProvider } from '../src/providers/mock';
import { checkNutrition, checkWorkout } from '../src/safety';
import { aiContext } from './fixtures';

const meal = (slot: 'breakfast' | 'lunch' | 'dinner' | 'snack', title: string, ingredients: string[]) => ({
  slot,
  title,
  description: `${title}.`,
  keyIngredients: ingredients,
});
const nutrition = (overrides: Partial<NutritionAgentOutput> = {}): NutritionAgentOutput => ({
  summary: 'Balanced day.',
  meals: [
    meal('breakfast', 'Oat porridge', ['oats', 'banana']),
    meal('lunch', 'Rice and beans', ['rice', 'kidney beans']),
    meal('dinner', 'Quinoa skillet', ['quinoa', 'chickpeas']),
    meal('snack', 'Fruit', ['apple']),
  ],
  tips: [],
  ...overrides,
});
const workout = (exercises: string[], overrides: Partial<WorkoutAgentOutput> = {}): WorkoutAgentOutput => ({
  summary: 'Starter week.',
  sessions: [{ day: 1, title: 'Day 1', focus: 'strength', exercises: exercises.map((name) => ({ name, prescription: '3 x 10' })), notes: '' }],
  safetyNotes: [],
  ...overrides,
});
const baseWorkout = { injuries: [], workoutLocation: 'gym', sessionsPerWeek: 1, lowIntensity: false };

describe('deterministic plan numbers', () => {
  it('splits the daily target into budgets that sum exactly', () => {
    for (const daily of [1200, 1500, 1847, 2333, 3100]) {
      const budgets = mealBudgets(daily);
      expect(budgets.map((b) => b.slot)).toEqual(['breakfast', 'lunch', 'dinner', 'snack']);
      expect(budgets.reduce((sum, b) => sum + b.kcal, 0)).toBe(daily);
    }
    expect(mealBudgets(2000)).toEqual([
      { slot: 'breakfast', kcal: 500 },
      { slot: 'lunch', kcal: 700 },
      { slot: 'dinner', kcal: 600 },
      { slot: 'snack', kcal: 200 },
    ]);
  });

  it('derives sessions from frequency, capped for beginners and cardiometabolic flags', () => {
    expect(sessionsPerWeek({ workoutFrequency: '1_2_days', experienceLevel: 'advanced', healthFlags: [] })).toBe(2);
    expect(sessionsPerWeek({ workoutFrequency: 'every_day', experienceLevel: 'advanced', healthFlags: [] })).toBe(6);
    expect(sessionsPerWeek({ workoutFrequency: 'every_day', experienceLevel: 'beginner', healthFlags: [] })).toBe(4);
    expect(sessionsPerWeek({ workoutFrequency: '5_6_days', experienceLevel: 'advanced', healthFlags: ['cardiometabolic'] })).toBe(4);
  });
});

describe('nutrition safety rules', () => {
  it('accepts a compliant plan', () => {
    expect(checkNutrition(nutrition(), { diet: 'vegan', allergies: ['peanuts', 'gluten'] })).toEqual([]);
  });

  it('rejects listed allergens anywhere in a meal, including compound words', () => {
    const plan = nutrition({ meals: [meal('breakfast', 'Toast', ['wholewheat bread']), ...nutrition().meals.slice(1)] });
    expect(checkNutrition(plan, { diet: 'non_vegetarian', allergies: ['gluten'] }).map((v) => v.rule)).toContain('allergen:gluten');
    const nutty = nutrition({ meals: [meal('snack', 'Trail mix', ['peanuts', 'raisins']), ...nutrition().meals.slice(0, 3)] });
    expect(checkNutrition(nutty, { diet: 'non_vegetarian', allergies: ['peanuts'] }).map((v) => v.rule)).toContain('allergen:peanuts');
  });

  it('enforces the diet', () => {
    const chicken = nutrition({ meals: [meal('lunch', 'Chicken bowl', ['chicken', 'rice']), ...nutrition().meals.filter((m) => m.slot !== 'lunch')] });
    expect(checkNutrition(chicken, { diet: 'vegetarian', allergies: [] }).map((v) => v.rule)).toContain('diet');
    expect(checkNutrition(chicken, { diet: 'non_vegetarian', allergies: [] })).toEqual([]);
    const paneer = nutrition({ meals: [meal('lunch', 'Paneer wrap', ['paneer']), ...nutrition().meals.filter((m) => m.slot !== 'lunch')] });
    expect(checkNutrition(paneer, { diet: 'vegan', allergies: [] }).map((v) => v.rule)).toContain('diet');
    expect(checkNutrition(paneer, { diet: 'vegetarian', allergies: [] })).toEqual([]);
  });

  it('rejects medical claims and model-written calorie numbers', () => {
    expect(checkNutrition(nutrition({ summary: 'This plan will cure diabetes.' }), { diet: 'vegan', allergies: [] }).map((v) => v.rule)).toContain(
      'medical_claim',
    );
    expect(checkNutrition(nutrition({ tips: ['Keep breakfast near 450 kcal.'] }), { diet: 'vegan', allergies: [] }).map((v) => v.rule)).toContain(
      'model_calorie_number',
    );
  });

  it('rejects duplicate meal slots', () => {
    const dup = nutrition({ meals: [...nutrition().meals.slice(0, 3), meal('breakfast', 'Fruit', ['apple'])] });
    expect(checkNutrition(dup, { diet: 'vegan', allergies: [] }).map((v) => v.rule)).toContain('meal_slots');
  });
});

describe('workout safety rules', () => {
  it('avoids exercises that load an injured area', () => {
    expect(checkWorkout(workout(['Jump squat', 'Glute bridge']), { ...baseWorkout, injuries: ['knee'] }).map((v) => v.rule)).toContain('injury:knee');
    expect(checkWorkout(workout(['Overhead press', 'Glute bridge']), { ...baseWorkout, injuries: ['shoulder'] }).map((v) => v.rule)).toContain(
      'injury:shoulder',
    );
    expect(checkWorkout(workout(['Bird dog', 'Glute bridge']), { ...baseWorkout, injuries: ['knee', 'back'] })).toEqual([]);
  });

  it('keeps home plans equipment-free and low-intensity plans moderate', () => {
    expect(checkWorkout(workout(['Barbell row', 'Plank']), { ...baseWorkout, workoutLocation: 'home' }).map((v) => v.rule)).toContain('equipment:home');
    expect(checkWorkout(workout(['HIIT circuit', 'Plank']), { ...baseWorkout, lowIntensity: true }).map((v) => v.rule)).toContain('intensity');
  });

  it('requires exactly the session count chosen by the app', () => {
    expect(checkWorkout(workout(['Plank', 'Bird dog']), { ...baseWorkout, sessionsPerWeek: 3 }).map((v) => v.rule)).toContain('session_count');
  });
});

describe('strict JSON schema for structured output', () => {
  const walk = (node: Record<string, unknown>, visit: (n: Record<string, unknown>) => void) => {
    visit(node);
    for (const child of Object.values((node.properties as Record<string, Record<string, unknown>>) ?? {})) walk(child, visit);
    if (node.items) walk(node.items as Record<string, unknown>, visit);
  };

  it.each([
    ['nutrition', NutritionAgentOutputSchema],
    ['workout', WorkoutAgentOutputSchema],
  ])('%s: every object closed and every property required', (_name, schema) => {
    const json = toStrictJsonSchema(schema);
    let objects = 0;
    walk(json, (node) => {
      if (node.type !== 'object') return;
      objects += 1;
      expect(node.additionalProperties).toBe(false);
      expect([...(node.required as string[])].sort()).toEqual(Object.keys(node.properties as object).sort());
    });
    expect(objects).toBeGreaterThan(1);
    expect(JSON.stringify(json)).not.toMatch(/"(\$schema|minLength|maxLength|minItems|maxItems|minimum|maximum)"/);
  });

  it('agents carry the strict schema', () => {
    expect(nutritionAgent.jsonSchema).toEqual(toStrictJsonSchema(NutritionAgentOutputSchema));
    expect(workoutAgent.jsonSchema).toEqual(toStrictJsonSchema(WorkoutAgentOutputSchema));
  });
});

describe('agent inputs', () => {
  it('contain no identifiers, free text or raw health conditions', () => {
    const ctx = aiContext({ hasOtherAllergies: true, healthFlags: ['cardiometabolic'], injuries: ['knee'] });
    const n = nutritionInput(ctx, mealBudgets(ctx.targets.calories));
    const w = workoutInput(ctx, 3);
    for (const input of [n, w]) {
      const raw = JSON.stringify(input);
      expect(raw).not.toContain(ctx.userId);
      expect(raw).not.toMatch(/cardiometabolic|healthFlags|ageBand/);
    }
    expect(n.cautious).toBe(true);
    expect(w.lowIntensity).toBe(true);
    expect(w.avoidStressOn).toEqual(['knee']);
  });
});

describe('mock provider', () => {
  const provider = new MockProvider();
  const allergySets: string[][] = [[], ...ALLERGIES.filter((a) => a !== 'none').map((a) => [a]), ALLERGIES.filter((a) => a !== 'none')];

  it('produces schema-valid, rule-compliant meals for every diet and allergy combination', async () => {
    for (const diet of DIETS) {
      for (const allergies of allergySets) {
        const input = nutritionInput(aiContext({ diet, allergies }), mealBudgets(2000));
        const { json } = await provider.generateStructured({ ...nutritionAgent, input, maxTokens: 1, requestId: 'r', jsonSchema: {} });
        const parsed = NutritionAgentOutputSchema.parse(json);
        expect(nutritionAgent.check(parsed, input), `${diet} ${allergies.join(',')}`).toEqual([]);
      }
    }
  });

  it('produces compliant workouts for every injury, location and frequency', async () => {
    for (const injury of INJURIES) {
      for (const location of WORKOUT_LOCATIONS) {
        for (const sessions of [1, 2, 3, 4, 5, 6]) {
          const ctx = aiContext({ injuries: injury === 'none' ? [] : [injury], workoutLocation: location, experienceLevel: 'beginner' });
          const input = workoutInput(ctx, sessions);
          const { json } = await provider.generateStructured({ ...workoutAgent, input, maxTokens: 1, requestId: 'r', jsonSchema: {} });
          const parsed = WorkoutAgentOutputSchema.parse(json);
          expect(workoutAgent.check(parsed, input), `${injury} ${location} ${sessions}`).toEqual([]);
        }
      }
    }
  });
});
