import { createHash } from 'node:crypto';
import {
  FoodEstimateRequestSchema,
  FoodItemSchema,
  FoodSuggestRequestSchema,
  mealBudgets,
  type FoodEstimateResponse,
  type FoodItem,
  type FoodSuggestResponse,
} from '@fitzen/contracts';
import type { RedisClient } from '@fitzen/backend-shared';
import { AppError, NO_CACHE, consumeRateLimit, parseWith, type Cache, type Logger } from '@fitzen/backend-shared';
import type { TokenBudget } from './budget';
import { ContextError, type ContextClient } from './contextClient';
import { atwaterKcal, foodEstimateAgent, foodSuggestAgent } from './agents/foodAgents';
import { runAgent } from './agents/runAgent';
import type { PlanAgent } from './agents/types';
import { ProviderError, type LlmProvider } from './providers/types';

const ESTIMATE_CACHE_TTL_S = 30 * 24 * 60 * 60;
const FOOD_AI_PER_WINDOW = 20;
const FOOD_AI_WINDOW_S = 10 * 60;
const ESTIMATE_NOTE = 'Estimated values. Adjust the portion if yours was different.';
const SUGGEST_NOTE = 'Estimated nutrition per serving. Suggestions follow your diet and allergy settings.';

type Numbers = { kcal: number; carbsG: number; proteinG: number; fatG: number; fiberG: number; sugarG: number };

/** Calories always follow the macros; fiber and sugar cannot exceed carbs. */
export function reconcile<T extends Numbers>(item: T): T {
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const carbsG = round1(item.carbsG);
  return {
    ...item,
    carbsG,
    proteinG: round1(item.proteinG),
    fatG: round1(item.fatG),
    fiberG: round1(Math.min(item.fiberG, carbsG)),
    sugarG: round1(Math.min(item.sugarG, carbsG)),
    kcal: atwaterKcal(item),
  };
}

export function createFoodService(deps: {
  redis: RedisClient;
  provider: LlmProvider | null;
  budget: TokenBudget;
  contextClient: ContextClient;
  cache?: Cache;
  logger: Logger;
  maxTokens: number;
}) {
  const cache = deps.cache ?? NO_CACHE;

  /** One agent call with a single retry for output that failed validation. */
  async function run<I extends object, O>(agent: PlanAgent<I, O>, input: I, userId: string, requestId: string): Promise<O> {
    if (!deps.provider) throw new AppError(503, 'AI_UNAVAILABLE', 'AI features are turned off on this server.');
    const limit = await consumeRateLimit(deps.redis, `ai-food:${userId}`, FOOD_AI_PER_WINDOW, FOOD_AI_WINDOW_S);
    if (!limit.allowed) {
      throw new AppError(429, 'RATE_LIMITED', 'You are asking the AI very quickly. Please wait a few minutes.');
    }
    const agentDeps = { provider: deps.provider, budget: deps.budget, logger: deps.logger, maxTokens: deps.maxTokens };
    for (let attempt = 0; ; attempt += 1) {
      try {
        return (await runAgent(agent, input, { userId, requestId }, agentDeps)).output;
      } catch (err) {
        if (!(err instanceof ProviderError)) throw err;
        if (err.kind === 'invalid_output' && attempt === 0) continue;
        if (err.kind === 'budget_exceeded' || err.kind === 'rate_limited') {
          throw new AppError(429, 'RATE_LIMITED', 'The AI is busy right now. Please try again in a minute.');
        }
        if (err.kind === 'invalid_output') {
          throw new AppError(502, 'AI_UNAVAILABLE', 'The AI could not give a safe answer. Please try again.');
        }
        throw new AppError(503, 'AI_UNAVAILABLE', 'The AI is unavailable right now. Please try again.');
      }
    }
  }

  return {
    async estimate(userId: string, body: unknown, requestId: string): Promise<FoodEstimateResponse> {
      const { text, slot } = parseWith(FoodEstimateRequestSchema, body);
      const normalized = text.toLowerCase().replace(/\s+/g, ' ').trim();
      const cacheKey = `food-estimate:v1:${createHash('sha256').update(normalized).digest('hex')}`;
      const cached = await cache.get<FoodItem[]>(cacheKey);
      if (cached?.length) return { items: cached, note: ESTIMATE_NOTE };

      const output = await run(foodEstimateAgent, { description: text, meal: slot ?? null }, userId, requestId);
      if (!output.recognised || output.items.length === 0) {
        throw new AppError(422, 'RULE_VIOLATION', "That doesn't look like food. Try something like “2 idli with sambar”.");
      }
      const items = output.items.map((raw) => {
        const item = reconcile(raw);
        return FoodItemSchema.parse({
          name: item.name,
          kind: item.isDish ? 'meal' : 'food',
          source: 'ai',
          servingLabel: item.servingLabel,
          servingGrams: item.servingGrams,
          kcal: item.kcal,
          carbsG: item.carbsG,
          proteinG: item.proteinG,
          fatG: item.fatG,
          fiberG: item.fiberG,
          sugarG: item.sugarG,
        });
      });
      await cache.set(cacheKey, items, ESTIMATE_CACHE_TTL_S);
      return { items, note: ESTIMATE_NOTE };
    },

    async suggest(userId: string, body: unknown, requestId: string): Promise<FoodSuggestResponse> {
      const { slot, kind, remainingKcal, exclude } = parseWith(FoodSuggestRequestSchema, body);
      let ctx;
      try {
        ctx = await deps.contextClient.getPlanContext(userId, requestId, 'meal_suggestion');
      } catch (err) {
        if (err instanceof ContextError && err.kind === 'not_found') {
          throw new AppError(404, 'PROFILE_NOT_FOUND', 'Finish setting up your profile to get suggestions.');
        }
        deps.logger.warn({ requestId, kind: (err as ContextError).kind }, 'context unavailable for suggestions');
        throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Service temporarily unavailable.');
      }
      const slotBudget = mealBudgets(ctx.targets.calories).find((b) => b.slot === slot)!.kcal;
      // The app's remaining calories may be lower than the plan budget, never higher.
      const kcalBudget = Math.max(150, Math.min(slotBudget, remainingKcal ?? slotBudget));

      const output = await run(
        foodSuggestAgent,
        {
          meal: slot,
          style: kind,
          alreadyShown: exclude,
          kcalBudget,
          goal: ctx.fitnessGoal,
          diet: ctx.diet,
          allergies: ctx.allergies,
          hasUnlistedAllergy: ctx.hasOtherAllergies,
          cautious: ctx.healthFlags.includes('cardiometabolic'),
          supportive: ctx.healthFlags.includes('eating_disorder_history'),
          language: ctx.language,
        },
        userId,
        requestId,
      );
      const recipes = output.recipes.map((raw) => {
        const recipe = reconcile(raw);
        return FoodItemSchema.parse({
          name: recipe.title,
          kind,
          source: 'ai',
          servingLabel: recipe.servingLabel,
          servingGrams: recipe.servingGrams,
          kcal: recipe.kcal,
          carbsG: recipe.carbsG,
          proteinG: recipe.proteinG,
          fatG: recipe.fatG,
          fiberG: recipe.fiberG,
          sugarG: recipe.sugarG,
          ingredients: recipe.ingredients,
          steps: recipe.steps,
        });
      });
      return { recipes, note: SUGGEST_NOTE };
    },
  };
}

export type FoodService = ReturnType<typeof createFoodService>;
