import { z } from 'zod';
import { CorsOriginsSchema, LogLevelSchema, NodeEnvSchema, PortSchema, SecretSchema, parseEnv } from '@fitzen/backend-shared';

const schema = z.object({
  NODE_ENV: NodeEnvSchema,
  LOG_LEVEL: LogLevelSchema,
  SOCIAL_HOST: z.string().default('127.0.0.1'),
  SOCIAL_PORT: PortSchema.default(4004),
  SOCIAL_MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'Must be a mongodb:// or mongodb+srv:// URI'),
  SOCIAL_MONGO_DB: z
    .string()
    .regex(/^fitzen_social(_[a-z0-9]+)?$/, 'Must be fitzen_social or fitzen_social_<suffix>')
    .default('fitzen_social'),
  INTERNAL_AUTH_SECRET: SecretSchema,
  CORS_ORIGINS: CorsOriginsSchema,
  /** Abuse guard: posts one user may create per rolling 24 hours. */
  SOCIAL_POSTS_PER_DAY: z.coerce.number().int().min(1).max(500).default(30),
});

export type SocialConfig = z.infer<typeof schema>;

export const INTERNAL_AUDIENCE = 'social-service';

export function loadConfig(source: NodeJS.ProcessEnv = process.env): SocialConfig {
  return parseEnv(schema, source);
}
