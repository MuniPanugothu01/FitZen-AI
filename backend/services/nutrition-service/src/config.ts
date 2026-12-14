import { z } from 'zod';
import {
  CorsOriginsSchema,
  LogLevelSchema,
  NodeEnvSchema,
  PortSchema,
  SecretSchema,
  UpstashCacheEnvSchema,
  parseEnv,
} from '@fitzen/backend-shared';

const schema = z
  .object({
    NODE_ENV: NodeEnvSchema,
    LOG_LEVEL: LogLevelSchema,
    NUTRITION_HOST: z.string().default('127.0.0.1'),
    NUTRITION_PORT: PortSchema.default(4005),
    NUTRITION_MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'Must be a mongodb:// or mongodb+srv:// URI'),
    NUTRITION_MONGO_DB: z
      .string()
      .regex(/^fitzen_nutrition(_[a-z0-9]+)?$/, 'Must be fitzen_nutrition or fitzen_nutrition_<suffix>')
      .default('fitzen_nutrition'),
    INTERNAL_AUTH_SECRET: SecretSchema,
    CORS_ORIGINS: CorsOriginsSchema,
    /** Food search: `off` = Open Food Facts (free, no key), `none` = search off. */
    FOOD_SEARCH_PROVIDER: z.enum(['off', 'none']).default('off'),
    /** Open Food Facts full-text search (Search-a-licious). */
    OFF_SEARCH_URL: z.url().default('https://search.openfoodfacts.org'),
    /** Open Food Facts asks every app to identify itself: "AppName/Version (contact)". */
    OFF_USER_AGENT: z.string().min(5).default('FitZen/1.0 (support@fitzen.app)'),
    /** Upstream allows 10 searches/min per IP; stay below it. Cached queries do not count. */
    OFF_SEARCHES_PER_MINUTE: z.coerce.number().int().min(1).max(10).default(8),
    FOOD_SEARCH_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(20_000).default(6_000),
    /** Abuse guard: log entries one user may add per rolling 24 hours. */
    NUTRITION_ENTRIES_PER_DAY: z.coerce.number().int().min(10).max(1_000).default(150),
    ...UpstashCacheEnvSchema,
  })
  .superRefine((env, ctx) => {
    if (Boolean(env.UPSTASH_REDIS_REST_URL) !== Boolean(env.UPSTASH_REDIS_REST_TOKEN)) {
      ctx.addIssue({ code: 'custom', path: ['UPSTASH_REDIS_REST_TOKEN'], message: 'Set both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, or neither' });
    }
  });

export type NutritionConfig = z.infer<typeof schema>;

export const INTERNAL_AUDIENCE = 'nutrition-service';

export function loadConfig(source: NodeJS.ProcessEnv = process.env): NutritionConfig {
  return parseEnv(schema, source);
}
