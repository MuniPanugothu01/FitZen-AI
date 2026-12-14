import { z } from 'zod';
import {
  BooleanStringSchema,
  CorsOriginsSchema,
  LogLevelSchema,
  NodeEnvSchema,
  PortSchema,
  SecretSchema,
  UpstashCacheEnvSchema,
  parseEnv,
  validateRedisUrl,
} from '@fitzen/backend-shared';

const int = (min: number, max: number, fallback: number) => z.coerce.number().int().min(min).max(max).default(fallback);
const money = (fallback: number) => z.coerce.number().min(0).max(1_000).default(fallback);

const schema = z
  .object({
    NODE_ENV: NodeEnvSchema,
    LOG_LEVEL: LogLevelSchema,
    AI_HOST: z.string().default('127.0.0.1'),
    AI_PORT: PortSchema.default(4003),
    AI_WORKER_HEALTH_PORT: PortSchema.default(4013),
    AI_MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'Must be a mongodb:// or mongodb+srv:// URI'),
    AI_MONGO_DB: z
      .string()
      .regex(/^fitzen_ai(_[a-z0-9]+)?$/, 'Must be fitzen_ai or fitzen_ai_<suffix>')
      .default('fitzen_ai'),
    REDIS_URL: z.string().min(1),
    REDIS_REQUIRE_TLS: BooleanStringSchema.default(false),
    INTERNAL_AUTH_SECRET: SecretSchema,
    CORS_ORIGINS: CorsOriginsSchema,
    PROFILE_SERVICE_URL: z.url().default('http://127.0.0.1:4002'),
    /** Shared only with profile-service; signs per-user, single-scope context requests. */
    AI_CONTEXT_SECRET: SecretSchema,
    CONTEXT_TIMEOUT_MS: int(500, 15_000, 4_000),

    /** `mock` = deterministic demo plans (dev/test only), `groq` = live calls, `disabled` = no plans. */
    AI_PROVIDER: z.enum(['mock', 'groq', 'disabled']).default('mock'),
    /** Second switch for paid calls. Live provider calls happen only when this is true. */
    AI_LIVE_CALLS_ENABLED: BooleanStringSchema.default(false),
    /** Checked only when AI_PROVIDER=groq; empty means unset. */
    GROQ_API_KEY: z
      .string()
      .optional()
      .transform((value) => value?.trim() || undefined),
    GROQ_BASE_URL: z.url().default('https://api.groq.com/openai/v1'),
    GROQ_MODEL: z.string().min(1).default('openai/gpt-oss-20b'),
    /** USD per million tokens for GROQ_MODEL; used for the cost budget. */
    GROQ_PRICE_INPUT_PER_M: money(0.17),
    GROQ_PRICE_OUTPUT_PER_M: money(0.36),
    AI_REQUEST_TIMEOUT_MS: int(2_000, 120_000, 30_000),
    AI_MAX_COMPLETION_TOKENS: int(256, 8_000, 2_000),
    /** In-call retries for network errors and 5xx; job-level retries cover the rest. */
    AI_PROVIDER_MAX_RETRIES: int(0, 3, 1),
    AI_PROVIDER_RPM: int(1, 1_000, 30),
    AI_DAILY_TOKEN_BUDGET: int(1_000, 100_000_000, 300_000),
    AI_USER_DAILY_TOKEN_BUDGET: int(1_000, 10_000_000, 30_000),
    AI_DAILY_COST_BUDGET_USD: money(1),

    /**
     * Meal photos: `none` = off (app keeps default photos), `mock` = dev/test only,
     * `tavily` = web image search, `gemini` = AI-generated. Both live options are paid calls.
     */
    AI_IMAGE_PROVIDER: z.enum(['none', 'mock', 'tavily', 'gemini']).default('none'),
    /** Checked only when AI_IMAGE_PROVIDER=tavily; empty means unset. */
    TAVILY_API_KEY: z
      .string()
      .optional()
      .transform((value) => value?.trim() || undefined),
    TAVILY_BASE_URL: z.url().default('https://api.tavily.com'),
    /** Optional Upstash REST cache; caches meal-photo search results (no user data). */
    ...UpstashCacheEnvSchema,
    /** Optional comma-separated sites to take photos from (e.g. unsplash.com,pexels.com). Empty = whole web. */
    TAVILY_IMAGE_DOMAINS: z
      .string()
      .default('')
      .transform((value) => value.split(',').map((d) => d.trim().toLowerCase()).filter(Boolean)),
    /** Checked only when AI_IMAGE_PROVIDER=gemini; empty means unset. */
    GEMINI_API_KEY: z
      .string()
      .optional()
      .transform((value) => value?.trim() || undefined),
    GEMINI_BASE_URL: z.url().default('https://generativelanguage.googleapis.com/v1beta'),
    GEMINI_IMAGE_MODEL: z.string().min(1).default('gemini-3.1-flash-lite-image'),
    AI_IMAGE_TIMEOUT_MS: int(5_000, 180_000, 90_000),
    /** Estimated USD per image; counted against AI_DAILY_COST_BUDGET_USD. */
    AI_IMAGE_COST_USD: money(0.04),
    AI_IMAGE_DAILY_LIMIT: int(1, 100_000, 40),
    AI_IMAGE_USER_DAILY_LIMIT: int(1, 100, 12),
    AI_IMAGE_PROVIDER_RPM: int(1, 1_000, 10),
    /** Food photos are shared by everyone, so each name is fetched at most once. */
    AI_FOOD_PHOTO_DAILY_LIMIT: int(0, 100_000, 300),
    AI_FOOD_PHOTO_USER_DAILY_LIMIT: int(0, 1_000, 60),

    AI_MAX_PLAN_RUNS_PER_DAY: int(1, 50, 3),
    AI_WORKER_CONCURRENCY: int(1, 20, 2),
    /** Queue-wide cap on plan jobs started per minute, across worker instances. */
    AI_JOBS_PER_MINUTE: int(1, 1_000, 20),
  })
  .superRefine((env, ctx) => {
    if (env.AI_CONTEXT_SECRET === env.INTERNAL_AUTH_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['AI_CONTEXT_SECRET'], message: 'Must differ from INTERNAL_AUTH_SECRET' });
    }
    if (env.AI_PROVIDER === 'groq') {
      if (!env.GROQ_API_KEY || env.GROQ_API_KEY.length < 20) {
        ctx.addIssue({ code: 'custom', path: ['GROQ_API_KEY'], message: 'A valid key is required when AI_PROVIDER=groq' });
      }
      if (!env.AI_LIVE_CALLS_ENABLED) {
        ctx.addIssue({ code: 'custom', path: ['AI_LIVE_CALLS_ENABLED'], message: 'Must be true to use AI_PROVIDER=groq (paid calls)' });
      }
    }
    if (Boolean(env.UPSTASH_REDIS_REST_URL) !== Boolean(env.UPSTASH_REDIS_REST_TOKEN)) {
      ctx.addIssue({ code: 'custom', path: ['UPSTASH_REDIS_REST_TOKEN'], message: 'Set both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, or neither' });
    }
    if (env.AI_IMAGE_PROVIDER === 'tavily') {
      if (!env.TAVILY_API_KEY || env.TAVILY_API_KEY.length < 20) {
        ctx.addIssue({ code: 'custom', path: ['TAVILY_API_KEY'], message: 'A valid key is required when AI_IMAGE_PROVIDER=tavily' });
      }
      if (!env.AI_LIVE_CALLS_ENABLED) {
        ctx.addIssue({ code: 'custom', path: ['AI_LIVE_CALLS_ENABLED'], message: 'Must be true to use AI_IMAGE_PROVIDER=tavily (paid calls)' });
      }
    }
    if (env.AI_IMAGE_PROVIDER === 'gemini') {
      if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY.length < 20) {
        ctx.addIssue({ code: 'custom', path: ['GEMINI_API_KEY'], message: 'A valid key is required when AI_IMAGE_PROVIDER=gemini' });
      }
      if (!env.AI_LIVE_CALLS_ENABLED) {
        ctx.addIssue({ code: 'custom', path: ['AI_LIVE_CALLS_ENABLED'], message: 'Must be true to use AI_IMAGE_PROVIDER=gemini (paid calls)' });
      }
    }
    if (env.NODE_ENV === 'production') {
      if (env.AI_PROVIDER === 'mock') {
        ctx.addIssue({ code: 'custom', path: ['AI_PROVIDER'], message: 'mock is not allowed in production' });
      }
      if (env.AI_IMAGE_PROVIDER === 'mock') {
        ctx.addIssue({ code: 'custom', path: ['AI_IMAGE_PROVIDER'], message: 'mock is not allowed in production' });
      }
      if (!env.REDIS_REQUIRE_TLS) {
        ctx.addIssue({ code: 'custom', path: ['REDIS_REQUIRE_TLS'], message: 'Must be true in production' });
      }
    }
    try {
      validateRedisUrl(env.REDIS_URL, { requireTls: env.REDIS_REQUIRE_TLS });
    } catch (err) {
      ctx.addIssue({ code: 'custom', path: ['REDIS_URL'], message: (err as Error).message });
    }
  });

export type AiConfig = z.infer<typeof schema>;

export const INTERNAL_AUDIENCE = 'ai-orchestrator';
/** Must match AI_CONTEXT_AUTH in profile-service. */
export const AI_CONTEXT_AUTH = {
  issuer: 'fitzen-ai-orchestrator',
  audience: 'profile-service',
  scope: 'profile:ai-context:read',
} as const;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AiConfig {
  return parseEnv(schema, source);
}
