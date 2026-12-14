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
    GATEWAY_HOST: z.string().default('0.0.0.0'),
    GATEWAY_PORT: PortSchema.default(8080),
    AUTH_SERVICE_URL: z.url().default('http://127.0.0.1:4001'),
    PROFILE_SERVICE_URL: z.url().default('http://127.0.0.1:4002'),
    AI_ORCHESTRATOR_URL: z.url().default('http://127.0.0.1:4003'),
    SOCIAL_SERVICE_URL: z.url().default('http://127.0.0.1:4004'),
    NUTRITION_SERVICE_URL: z.url().default('http://127.0.0.1:4005'),
    UPSTREAM_TIMEOUT_MS: z.coerce.number().int().min(500).max(30_000).default(8_000),
    REDIS_URL: z.string().min(1),
    REDIS_REQUIRE_TLS: BooleanStringSchema.default(false),
    JWT_PUBLIC_KEY: z
      .string()
      .min(1)
      .transform((value) => value.replace(/\\n/g, '\n').trim())
      .refine((value) => value.includes('BEGIN PUBLIC KEY'), 'Must be a PEM public key'),
    JWT_ISSUER: z.string().default('fitzen-auth'),
    JWT_AUDIENCE: z.string().default('fitzen-api'),
    INTERNAL_AUTH_SECRET: SecretSchema,
    /** Number of trusted reverse-proxy hops in front of the gateway. 0 = trust none. */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(3).default(0),
    CORS_ORIGINS: CorsOriginsSchema,
    ENABLE_DEV_ROUTES: BooleanStringSchema.default(false),
    RATE_LIMIT_IP_PER_MIN: z.coerce.number().int().min(10).default(300),
    RATE_LIMIT_AUTH_IP_PER_MIN: z.coerce.number().int().min(3).default(30),
    RATE_LIMIT_USER_PER_MIN: z.coerce.number().int().min(10).default(120),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (env.ENABLE_DEV_ROUTES) {
        ctx.addIssue({ code: 'custom', path: ['ENABLE_DEV_ROUTES'], message: 'Not allowed in production' });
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

export type GatewayConfig = z.infer<typeof schema>;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): GatewayConfig {
  return parseEnv(schema, source);
}
