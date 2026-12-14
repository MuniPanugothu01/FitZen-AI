import type { Redis } from 'ioredis';
import { consumeRateLimit, type Logger } from '@fitzen/backend-shared';
import type { AiConfig } from './config';
import { ProviderError, type ProviderName, type TokenUsage } from './providers/types';

export type BudgetLimits = {
  dailyTokens: number;
  userDailyTokens: number;
  dailyCostUsd: number;
  /** USD per million tokens. Zero for the mock provider. */
  priceInputPerM: number;
  priceOutputPerM: number;
  providerRpm: number;
};

export function budgetLimits(config: AiConfig, live: boolean): BudgetLimits {
  return {
    dailyTokens: config.AI_DAILY_TOKEN_BUDGET,
    userDailyTokens: config.AI_USER_DAILY_TOKEN_BUDGET,
    dailyCostUsd: config.AI_DAILY_COST_BUDGET_USD,
    priceInputPerM: live ? config.GROQ_PRICE_INPUT_PER_M : 0,
    priceOutputPerM: live ? config.GROQ_PRICE_OUTPUT_PER_M : 0,
    providerRpm: config.AI_PROVIDER_RPM,
  };
}

export interface TokenBudget {
  /** Throws `budget_exceeded` (not retryable) or `rate_limited` (retryable) before a call. */
  reserve(userId: string, estimatedTokens: number): Promise<void>;
  record(userId: string, provider: ProviderName, usage: TokenUsage): Promise<void>;
}

const day = (now: Date) => now.toISOString().slice(0, 10);
const TTL_SEC = 2 * 24 * 60 * 60;

/**
 * Daily token and cost ceilings shared by every worker through Redis, plus a
 * requests-per-minute cap for live providers. Counters reset at 00:00 UTC.
 */
export function createRedisBudget(deps: {
  redis: Redis;
  limits: BudgetLimits;
  live: boolean;
  logger: Logger;
  now?: () => Date;
}): TokenBudget {
  const { redis, limits } = deps;
  const now = deps.now ?? (() => new Date());
  const keys = (userId: string) => {
    const d = day(now());
    return { tokens: `ai:budget:${d}:tokens`, user: `ai:budget:${d}:user:${userId}`, cost: `ai:budget:${d}:cost_micros` };
  };
  // USD per million tokens equals micro-USD per token.
  const costMicros = (input: number, output: number) => Math.ceil(input * limits.priceInputPerM + output * limits.priceOutputPerM);

  return {
    async reserve(userId, estimatedTokens) {
      const k = keys(userId);
      const [tokens, user, cost] = (await redis.mget(k.tokens, k.user, k.cost)).map((v) => Number(v ?? 0));
      const estimatedCost = costMicros(0, estimatedTokens);
      if (tokens! + estimatedTokens > limits.dailyTokens || cost! + estimatedCost > limits.dailyCostUsd * 1_000_000) {
        deps.logger.warn({ scope: 'global' }, 'ai daily budget reached');
        throw new ProviderError('budget_exceeded', 'Daily AI budget reached');
      }
      if (user! + estimatedTokens > limits.userDailyTokens) {
        deps.logger.warn({ scope: 'user' }, 'ai user daily budget reached');
        throw new ProviderError('budget_exceeded', 'Daily AI budget reached for this user');
      }
      if (deps.live) {
        const rate = await consumeRateLimit(redis, 'ai-provider', limits.providerRpm, 60);
        if (!rate.allowed) throw new ProviderError('rate_limited', 'Provider request rate cap reached');
      }
    },
    async record(userId, provider, usage) {
      const total = usage.inputTokens + usage.outputTokens;
      if (total === 0) return;
      const k = keys(userId);
      const micros = provider === 'mock' ? 0 : costMicros(usage.inputTokens, usage.outputTokens);
      await redis
        .multi()
        .incrby(k.tokens, total)
        .expire(k.tokens, TTL_SEC)
        .incrby(k.user, total)
        .expire(k.user, TTL_SEC)
        .incrby(k.cost, micros)
        .expire(k.cost, TTL_SEC)
        .exec();
    },
  };
}

export type ImageBudgetLimits = {
  dailyImages: number;
  userDailyImages: number;
  /** Estimated micro-USD per image; zero for the mock provider. */
  costMicrosPerImage: number;
  /** Shared with the token budget's daily cost ceiling. */
  dailyCostUsd: number;
  providerRpm: number;
};

export interface ImageBudget {
  /** Claims one image before a call. Throws `budget_exceeded` (not retryable) or `rate_limited` (retryable). */
  reserve(userId: string): Promise<void>;
}

/**
 * Daily image counts (global and per user) plus the shared daily cost ceiling.
 * A claim is counted before the call and kept even if the call fails, since a
 * failed request may still be billed.
 */
export function createRedisImageBudget(deps: {
  redis: Redis;
  limits: ImageBudgetLimits;
  live: boolean;
  logger: Logger;
  /** Separate daily counters per use (plan photos vs food photos); cost and provider rate are shared. */
  scope?: 'images' | 'food-photos';
  now?: () => Date;
}): ImageBudget {
  const { redis, limits } = deps;
  const scope = deps.scope ?? 'images';
  const now = deps.now ?? (() => new Date());

  return {
    async reserve(userId) {
      const d = day(now());
      const k = { images: `ai:budget:${d}:${scope}`, user: `ai:budget:${d}:${scope}:user:${userId}`, cost: `ai:budget:${d}:cost_micros` };
      const cost = Number((await redis.get(k.cost)) ?? 0);
      if (cost + limits.costMicrosPerImage > limits.dailyCostUsd * 1_000_000) {
        deps.logger.warn({ scope: 'global' }, 'ai daily cost budget reached (images)');
        throw new ProviderError('budget_exceeded', 'Daily AI budget reached');
      }
      if (deps.live) {
        const rate = await consumeRateLimit(redis, 'ai-image-provider', limits.providerRpm, 60);
        if (!rate.allowed) throw new ProviderError('rate_limited', 'Image provider request rate cap reached');
      }
      const result = await redis
        .multi()
        .incr(k.images)
        .expire(k.images, TTL_SEC)
        .incr(k.user)
        .expire(k.user, TTL_SEC)
        .exec();
      const images = Number(result?.[0]?.[1] ?? 0);
      const user = Number(result?.[2]?.[1] ?? 0);
      if (images > limits.dailyImages || user > limits.userDailyImages) {
        await redis.multi().decr(k.images).decr(k.user).exec();
        deps.logger.warn({ scope: images > limits.dailyImages ? 'global' : 'user' }, 'ai daily image limit reached');
        throw new ProviderError('budget_exceeded', 'Daily image limit reached');
      }
      if (limits.costMicrosPerImage > 0) {
        await redis.multi().incrby(k.cost, limits.costMicrosPerImage).expire(k.cost, TTL_SEC).exec();
      }
    },
  };
}
