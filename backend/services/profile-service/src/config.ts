import { z } from 'zod';
import {
  BooleanStringSchema,
  CorsOriginsSchema,
  LogLevelSchema,
  NodeEnvSchema,
  PortSchema,
  SecretSchema,
  UpstashRedisEnvSchema,
  parseEnv,
} from '@fitzen/backend-shared';

const schema = z
  .object({
    NODE_ENV: NodeEnvSchema,
    LOG_LEVEL: LogLevelSchema,
    PROFILE_HOST: z.string().default('127.0.0.1'),
    PROFILE_PORT: PortSchema.default(4002),
    PROFILE_MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'Must be a mongodb:// or mongodb+srv:// URI'),
    PROFILE_MONGO_DB: z
      .string()
      .regex(/^fitzen_profiles(_[a-z0-9]+)?$/, 'Must be fitzen_profiles or fitzen_profiles_<suffix>')
      .default('fitzen_profiles'),
    INTERNAL_AUTH_SECRET: SecretSchema,
    /** 32 random bytes, base64. Encrypts health conditions, injuries and drafts at rest. */
    PROFILE_FIELD_ENCRYPTION_KEY: z
      .string()
      .refine((value) => Buffer.from(value, 'base64').length === 32, 'Must be 32 bytes encoded as base64'),
    CORS_ORIGINS: CorsOriginsSchema,
    GOOGLE_WEB_CLIENT_ID: z.string().optional(),
    /**
     * Shared only with ai-orchestrator. Enables the internal AI context route;
     * must differ from INTERNAL_AUTH_SECRET.
     */
    AI_CONTEXT_SECRET: SecretSchema.optional(),
    /** Publish pending plan requests to the ai-plan queue. Requires Upstash REST credentials. */
    AI_PLAN_ENQUEUE_ENABLED: BooleanStringSchema.default(false),
    UPSTASH_REDIS_REST_URL: UpstashRedisEnvSchema.UPSTASH_REDIS_REST_URL.optional(),
    UPSTASH_REDIS_REST_TOKEN: UpstashRedisEnvSchema.UPSTASH_REDIS_REST_TOKEN.optional(),
    PLAN_RELAY_INTERVAL_MS: z.coerce.number().int().min(200).max(60_000).default(2_000),
  })
  .superRefine((env, ctx) => {
    if (env.AI_CONTEXT_SECRET && env.AI_CONTEXT_SECRET === env.INTERNAL_AUTH_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['AI_CONTEXT_SECRET'], message: 'Must differ from INTERNAL_AUTH_SECRET' });
    }
    if (env.AI_PLAN_ENQUEUE_ENABLED && (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN)) {
      ctx.addIssue({
        code: 'custom',
        path: ['UPSTASH_REDIS_REST_URL'],
        message: 'Required when AI_PLAN_ENQUEUE_ENABLED=true',
      });
    }
  });

export type ProfileConfig = z.infer<typeof schema>;

export const INTERNAL_AUDIENCE = 'profile-service';
/** Service-token contract for the AI context route (must match ai-orchestrator). */
export const AI_CONTEXT_AUTH = {
  issuer: 'fitzen-ai-orchestrator',
  audience: 'profile-service',
  scope: 'profile:ai-context:read',
} as const;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): ProfileConfig {
  return parseEnv(schema, source);
}
