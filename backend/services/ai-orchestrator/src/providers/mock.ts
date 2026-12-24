import type { MealSlot, NutritionAgentOutput, WorkoutAgentOutput } from '@fitzen/contracts';
import type { FoodEstimateInput, FoodEstimateOutput, FoodSuggestInput, FoodSuggestOutput } from '../agents/foodAgents';
import type { NutritionAgentInput } from '../agents/nutritionAgent';
import type { WorkoutAgentInput } from '../agents/workoutAgent';
import { checkDishes, checkNutrition, checkWorkout } from '../safety';
import type { LlmProvider, StructuredRequest, StructuredResult } from './types';

type Meal = NutritionAgentOutput['meals'][number];

/** Ordered richest-first; the last entry per slot is free of every listed allergen and fits a vegan diet. */
const MEALS: Record<MealSlot, Omit<Meal, 'slot'>[]> = {
  breakfast: [
    { title: 'Vegetable omelette with toast', description: 'Two-egg omelette with spinach and tomato, wholegrain toast on the side.', keyIngredients: ['eggs', 'spinach', 'tomato', 'wholegrain bread'] },
    { title: 'Greek yogurt bowl', description: 'Thick yogurt with berries and a spoon of seeds.', keyIngredients: ['yogurt', 'berries', 'pumpkin seeds'] },
    { title: 'Oat porridge with banana', description: 'Oats simmered in water with sliced banana, chia and cinnamon.', keyIngredients: ['rolled oats', 'banana', 'chia seeds', 'cinnamon'] },
  ],
  lunch: [
    { title: 'Grilled chicken rice bowl', description: 'Grilled chicken over brown rice with cucumber, carrot and lemon.', keyIngredients: ['chicken breast', 'brown rice', 'cucumber', 'carrot'] },
    { title: 'Paneer and vegetable wrap', description: 'Spiced paneer with peppers and onions in a wholewheat wrap.', keyIngredients: ['paneer', 'bell peppers', 'onion', 'wholewheat wrap'] },
    { title: 'Rajma rice with salad', description: 'Kidney bean curry with steamed rice and a crunchy vegetable salad.', keyIngredients: ['kidney beans', 'rice', 'tomato', 'cucumber'] },
  ],
  dinner: [
    { title: 'Baked salmon with vegetables', description: 'Oven-baked salmon with roasted broccoli and sweet potato.', keyIngredients: ['salmon', 'broccoli', 'sweet potato', 'olive oil'] },
    { title: 'Tofu stir-fry', description: 'Tofu and mixed vegetables stir-fried with garlic and ginger.', keyIngredients: ['tofu', 'mixed vegetables', 'garlic', 'ginger'] },
    { title: 'Chickpea and quinoa skillet', description: 'Quinoa cooked with chickpeas, zucchini, peppers and herbs.', keyIngredients: ['quinoa', 'chickpeas', 'zucchini', 'bell peppers'] },
  ],
  snack: [
    { title: 'Apple with almonds', description: 'A crisp apple and a small handful of almonds.', keyIngredients: ['apple', 'almonds'] },
    { title: 'Hummus with carrot sticks', description: 'Carrot and cucumber sticks with hummus.', keyIngredients: ['hummus', 'carrot', 'cucumber'] },
    { title: 'Roasted chana and fruit', description: 'Roasted chickpeas with a piece of seasonal fruit.', keyIngredients: ['roasted chickpeas', 'orange'] },
  ],
};

type Exercise = { name: string; prescription: string; gym?: boolean };
const EXERCISES: Exercise[] = [
  { name: 'Brisk walk warm-up', prescription: '5 min easy' },
  { name: 'Barbell back squat', prescription: '3 x 8', gym: true },
  { name: 'Bodyweight squat to chair', prescription: '3 x 10' },
  { name: 'Reverse lunge', prescription: '3 x 8 each side' },
  { name: 'Glute bridge', prescription: '3 x 12' },
  { name: 'Incline push-up', prescription: '3 x 8' },
  { name: 'Seated cable row', prescription: '3 x 10', gym: true },
  { name: 'Band pull-apart', prescription: '3 x 15' },
  { name: 'Bird dog', prescription: '3 x 8 each side' },
  { name: 'Dead bug', prescription: '3 x 8 each side' },
  { name: 'Side-lying leg raise', prescription: '2 x 12 each side' },
  { name: 'Stationary cycling', prescription: '10 min steady' },
  { name: 'Gentle full-body stretch', prescription: '5 min' },
];
const FOCUS = ['strength', 'cardio', 'mobility', 'mixed'] as const;
const SESSION_TITLES: Record<(typeof FOCUS)[number], string> = {
  strength: 'Full-body strength',
  cardio: 'Steady cardio',
  mobility: 'Mobility and core',
  mixed: 'Mixed circuit',
};
/** Spreads sessions across the week with rest days between where possible. */
const DAYS: Record<number, number[]> = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7] };

function mockNutrition(input: NutritionAgentInput): NutritionAgentOutput {
  const slots: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
  const meals = slots.map((slot) => {
    const pick = MEALS[slot].find((meal) => {
      const candidate = { summary: 'x', meals: [{ slot, ...meal }], tips: [] };
      return checkNutrition(candidate, { diet: input.diet, allergies: input.allergies }).length === 0;
    });
    return { slot, ...(pick ?? MEALS[slot][MEALS[slot].length - 1]!) };
  });
  return {
    summary: 'A simple, balanced day of meals sized to your daily target.',
    meals,
    tips: [
      input.waterMl
        ? `Aim for about ${(input.waterMl / 1000).toFixed(1)} L of water today — roughly ${Math.ceil(input.waterMl / 250)} glasses, one with each meal and the rest between.`
        : 'Drink water through the day.',
      'Prep lunch the night before to stay on track.',
    ],
  };
}

function mockWorkout(input: WorkoutAgentInput): WorkoutAgentOutput {
  const allowed = EXERCISES.filter((exercise) => {
    if (exercise.gym && input.workoutLocation === 'home') return false;
    const probe = { summary: 'x', safetyNotes: [], sessions: [{ day: 1, title: 'x', focus: 'mixed' as const, notes: '', exercises: [exercise, exercise] }] };
    return checkWorkout(probe, {
      injuries: input.avoidStressOn,
      workoutLocation: input.workoutLocation,
      sessionsPerWeek: 1,
      lowIntensity: input.lowIntensity,
    }).length === 0;
  });
  const perSession = Math.min(allowed.length, Math.max(2, Math.min(6, Math.floor(input.sessionDurationMin / 8))));
  const days = DAYS[input.sessionsPerWeek] ?? DAYS[3]!;
  return {
    summary: `A ${input.sessionsPerWeek}-day starter week that fits ${input.sessionDurationMin}-minute sessions.`,
    sessions: days.map((day, i) => ({
      day,
      title: SESSION_TITLES[FOCUS[i % FOCUS.length]!],
      focus: FOCUS[i % FOCUS.length]!,
      exercises: Array.from({ length: perSession }, (_, j) => allowed[(i + j) % allowed.length]!).map(({ name, prescription }) => ({ name, prescription })),
      notes: 'Move at a comfortable pace and rest 60-90 seconds between sets.',
    })),
    safetyNotes: ['Warm up for five minutes before each session.', 'Stop if you feel pain and choose an easier variation.'],
  };
}

function mockEstimate(input: FoodEstimateInput): FoodEstimateOutput {
  const name = input.description.trim().slice(0, 60);
  return {
    recognised: true,
    items: [{ name, isDish: true, servingLabel: '1 serving (250 g)', servingGrams: 250, kcal: 310, carbsG: 40, proteinG: 15, fatG: 10, fiberG: 4, sugarG: 6 }],
    note: 'Estimated values for one typical serving.',
  };
}

function mockSuggest(input: FoodSuggestInput): FoodSuggestOutput {
  const safe = MEALS[input.meal].filter(
    (meal) => checkDishes([{ label: meal.title, texts: [meal.title, meal.description, ...meal.keyIngredients] }], input).length === 0,
  );
  const fresh = safe.filter((meal) => !input.alreadyShown.includes(meal.title));
  const picks = fresh.length ? fresh : safe.length ? safe : [MEALS[input.meal][MEALS[input.meal].length - 1]!];
  // 50% carbs / 20% protein / 30% fat of ~90% of the budget.
  const kcal = input.kcalBudget * 0.9;
  return {
    recipes: picks.map((meal) => ({
      title: meal.title,
      description: meal.description,
      ingredients: meal.keyIngredients,
      steps: ['Prepare and wash the ingredients.', 'Cook, season to taste and serve warm.'],
      servingLabel: '1 plate',
      servingGrams: Math.max(150, Math.round(kcal / 1.6)),
      kcal: Math.round(kcal),
      carbsG: Math.round((kcal * 0.5) / 4),
      proteinG: Math.round((kcal * 0.2) / 4),
      fatG: Math.round((kcal * 0.3) / 9),
      fiberG: 6,
      sugarG: 8,
    })),
    note: 'Estimated nutrition per serving.',
  };
}

function mockFor(request: StructuredRequest): unknown {
  switch (request.task) {
    case 'nutrition':
      return mockNutrition(request.input as NutritionAgentInput);
    case 'workout':
      return mockWorkout(request.input as WorkoutAgentInput);
    case 'food_estimate':
      return mockEstimate(request.input as FoodEstimateInput);
    case 'food_suggest':
      return mockSuggest(request.input as FoodSuggestInput);
    case 'help_route':
      return { intent: 'app_help' };
    case 'help_support':
      return { reply: 'I can help with FitZen settings, reminders, units, and your account. What should we look at?' };
    case 'help_nutrition':
      return { reply: 'I can help with meals and nutrition. Tell me what you ate or what you want to plan.' };
    case 'help_workout':
      return { reply: 'I can help with workouts and activity. Tell me the session or goal you want to work on.' };
  }
}

/**
 * Deterministic development provider. Produces demo plans from the same agent
 * input a real model receives; output still goes through schema and safety
 * validation. Never enabled in production (see config).
 */
export class MockProvider implements LlmProvider {
  readonly name = 'mock' as const;
  readonly model = 'mock-plan-v1';

  constructor(private readonly override?: (request: StructuredRequest) => unknown) {}

  async generateStructured(request: StructuredRequest): Promise<StructuredResult> {
    const json = this.override ? this.override(request) : mockFor(request);
    return { json, model: this.model, usage: { inputTokens: 0, outputTokens: 0 } };
  }
}
