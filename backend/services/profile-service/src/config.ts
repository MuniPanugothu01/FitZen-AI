import { z } from 'zod';
import {
  BooleanStringSchema,
  CorsOriginsSchema,
  LogLevelSchema,
  NodeEnvSchema,
  PortSchema,
  SecretSchema,
  parseEnv,
  validateRedisUrl,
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
    /**
     * Shared only with ai-orchestrator. Enables the internal AI context route;
     * must differ from INTERNAL_AUTH_SECRET.
     */
    AI_CONTEXT_SECRET: SecretSchema.optional(),
    /** Publish pending plan requests to the ai-plan queue. Requires REDIS_URL. */
    AI_PLAN_ENQUEUE_ENABLED: BooleanStringSchema.default(false),
    REDIS_URL: z.string().min(1).optional(),
    REDIS_REQUIRE_TLS: BooleanStringSchema.default(false),
    PLAN_RELAY_INTERVAL_MS: z.coerce.number().int().min(200).max(60_000).default(2_000),
  })
  .superRefine((env, ctx) => {
    if (env.AI_CONTEXT_SECRET && env.AI_CONTEXT_SECRET === env.INTERNAL_AUTH_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['AI_CONTEXT_SECRET'], message: 'Must differ from INTERNAL_AUTH_SECRET' });
    }
    if (env.AI_PLAN_ENQUEUE_ENABLED && !env.REDIS_URL) {
      ctx.addIssue({ code: 'custom', path: ['REDIS_URL'], message: 'Required when AI_PLAN_ENQUEUE_ENABLED=true' });
    }
    if (env.REDIS_URL) {
      if (env.NODE_ENV === 'production' && !env.REDIS_REQUIRE_TLS) {
        ctx.addIssue({ code: 'custom', path: ['REDIS_REQUIRE_TLS'], message: 'Must be true in production' });
      }
      try {
        validateRedisUrl(env.REDIS_URL, { requireTls: env.REDIS_REQUIRE_TLS });
      } catch (err) {
        ctx.addIssue({ code: 'custom', path: ['REDIS_URL'], message: (err as Error).message });
      }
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
