import { z } from 'zod';
import {
  CorsOriginsSchema,
  LogLevelSchema,
  NodeEnvSchema,
  PortSchema,
  SecretSchema,
  parseEnv,
} from '@fitzen/backend-shared';

const schema = z.object({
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
});

export type ProfileConfig = z.infer<typeof schema>;

export const INTERNAL_AUDIENCE = 'profile-service';

export function loadConfig(source: NodeJS.ProcessEnv = process.env): ProfileConfig {
  return parseEnv(schema, source);
}
