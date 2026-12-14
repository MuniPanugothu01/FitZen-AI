import { NutritionAgentOutputSchema, type AiUserContext, type MealSlot, type NutritionAgentOutput } from '@fitzen/contracts';
import { checkNutrition } from '../safety';
import { toStrictJsonSchema } from './jsonSchema';
import type { PlanAgent } from './types';

export type NutritionAgentInput = {
  goal: string;
  diet: string;
  allergies: string[];
  /** The user listed an allergy we cannot name to the model; keep meals simple and labelled. */
  hasUnlistedAllergy: boolean;
  restrictions: string[];
  mealBudgets: { slot: MealSlot; kcal: number }[];
  macroTargets: { proteinG: number; carbsG: number; fatG: number };
  /** Daily water goal set by the app; tips may refer to it but never change it. */
  waterMl: number | null;
  cautious: boolean;
  language: string;
};

export function nutritionInput(ctx: AiUserContext, budgets: { slot: MealSlot; kcal: number }[]): NutritionAgentInput {
  return {
    goal: ctx.fitnessGoal,
    diet: ctx.diet,
    allergies: ctx.allergies,
    hasUnlistedAllergy: ctx.hasOtherAllergies,
    restrictions: ctx.targets.restrictions,
    mealBudgets: budgets,
    macroTargets: { proteinG: ctx.targets.proteinG, carbsG: ctx.targets.carbsG, fatG: ctx.targets.fatG },
    waterMl: ctx.targets.waterMl ?? null,
    cautious: ctx.healthFlags.includes('cardiometabolic'),
    language: ctx.language,
  };
}

const SYSTEM = [
  'You are the FitZen nutrition planner. You write one day of example meals for a general wellness app.',
  'The user message is JSON with the person\'s goal, diet, allergies and per-meal calorie budgets calculated by the app.',
  'Rules:',
  '- Return exactly four meals: breakfast, lunch, dinner, snack. Size each meal to its budget, but never write calorie or kcal numbers; the app shows the numbers.',
  '- Strictly follow the diet and never include any listed allergen, including as a minor ingredient. If hasUnlistedAllergy is true, prefer simple whole-food meals.',
  '- If cautious is true, favour low-sodium, high-fibre, minimally processed foods.',
  '- If waterMl is set, one tip should suggest practical ways to spread that much water through the day (say it in litres or glasses of 250 ml). Never suggest a different amount.',
  '- Practical home-cookable food, culturally neutral unless the language suggests a region.',
  '- No medical advice, diagnosis, treatment or supplement claims. Do not mention diseases or medication.',
  '- Write all text in the language given by the ISO code in "language".',
  '- Keep it short: summary under 250 characters; meal title under 60; description one sentence under 200 characters;',
  '  3 to 6 keyIngredients of 1-3 words each; at most 3 tips, each one sentence under 140 characters.',
].join('\n');

export const nutritionAgent: PlanAgent<NutritionAgentInput, NutritionAgentOutput> = {
  task: 'nutrition',
  schemaName: 'nutrition_day_plan',
  outputSchema: NutritionAgentOutputSchema,
  jsonSchema: toStrictJsonSchema(NutritionAgentOutputSchema),
  system: SYSTEM,
  check: (output, input) => checkNutrition(output, { diet: input.diet, allergies: input.allergies }),
};
