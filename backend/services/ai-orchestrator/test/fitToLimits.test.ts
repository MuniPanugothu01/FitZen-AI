import { describe, expect, it } from 'vitest';
import { NutritionAgentOutputSchema } from '@fitzen/contracts';
import { captureLogger } from '../../../test-support/helpers';
import { fitToLimits, limitsFor, shorten } from '../src/agents/fitToLimits';
import { nutritionAgent, type NutritionAgentInput } from '../src/agents/nutritionAgent';
import { runAgent } from '../src/agents/runAgent';
import type { TokenBudget } from '../src/budget';
import type { LlmProvider } from '../src/providers/types';

const long = (words: number) => Array.from({ length: words }, (_, i) => `word${i}`).join(' ');
const meal = (slot: string, ingredients: string[], description = 'Simple and filling.') => ({
  slot,
  title: `${slot} bowl`,
  description,
  keyIngredients: ingredients,
});
const wordy = (ingredients: string[]) => ({
  summary: 'Balanced day.',
  meals: [
    meal('breakfast', ['oats', 'banana'], long(60)),
    meal('lunch', ingredients),
    meal('dinner', ['quinoa', 'chickpeas']),
    meal('snack', ['apple']),
  ],
  tips: [long(40)],
});

const input: NutritionAgentInput = {
  goal: 'lose_weight',
  diet: 'vegan',
  allergies: ['peanuts'],
  hasUnlistedAllergy: false,
  restrictions: [],
  mealBudgets: [],
  macroTargets: { proteinG: 100, carbsG: 200, fatG: 60 },
  waterMl: null,
  cautious: false,
  language: 'en',
};
const budget = { reserve: async () => {}, record: async () => {} } as unknown as TokenBudget;
const providerReturning = (json: unknown): LlmProvider =>
  ({
    name: 'groq',
    model: 'test',
    generateStructured: async () => ({ json, usage: { inputTokens: 1, outputTokens: 1 }, model: 'test' }),
  }) as unknown as LlmProvider;
const run = (json: unknown) =>
  runAgent(nutritionAgent, input, { userId: 'u1', requestId: 'r1' }, {
    provider: providerReturning(json),
    budget,
    logger: captureLogger('fit-test').logger,
    maxTokens: 100,
  });

describe('fitting model output to schema limits', () => {
  it('shortens at a word break with an ellipsis', () => {
    expect(shorten('short', 10)).toBe('short');
    const cut = shorten('Rolled oats with warm cinnamon apples and toasted seeds', 30);
    expect(cut.length).toBeLessThanOrEqual(30);
    expect(cut).toBe('Rolled oats with warm…');
  });

  it('turns an over-long plan into a valid one and reports which fields changed', () => {
    const ingredients = ['rice', 'beans', 'corn', 'salsa', 'lime', 'onion', 'pepper', 'tomato', 'cilantro', 'avocado'];
    const fitted = fitToLimits(wordy(ingredients), limitsFor(NutritionAgentOutputSchema));
    expect(fitted.changed).toEqual(['meals.0.description', 'meals.1.keyIngredients', 'tips.0']);
    const parsed = NutritionAgentOutputSchema.parse(fitted.value);
    expect(parsed.meals[1]!.keyIngredients).toHaveLength(8);
    expect(parsed.meals[0]!.description.endsWith('…')).toBe(true);
  });

  it('accepts a shortened plan from the model', async () => {
    const { output } = await run(wordy(['rice', 'beans', 'corn', 'salsa', 'lime', 'onion', 'pepper', 'tomato', 'cilantro']));
    expect(output.meals).toHaveLength(4);
  });

  it('still rejects an allergen that only appears in a part that was trimmed away', async () => {
    const ingredients = ['rice', 'beans', 'corn', 'salsa', 'lime', 'onion', 'pepper', 'tomato', 'peanuts'];
    await expect(run(wordy(ingredients))).rejects.toMatchObject({ kind: 'invalid_output', message: 'nutrition output failed safety rules' });
  });
});
