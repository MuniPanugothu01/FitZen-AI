import { z } from 'zod';
import {
  CorsOriginsSchema,
  LogLevelSchema,
  MediaEnvSchema,
  NodeEnvSchema,
  PortSchema,
  SecretSchema,
  parseEnv,
} from '@fitzen/backend-shared';

const schema = z
  .object({
    NODE_ENV: NodeEnvSchema,
    LOG_LEVEL: LogLevelSchema,
    MEDIA_HOST: z.string().default('127.0.0.1'),
    MEDIA_PORT: PortSchema.default(4006),
    MEDIA_MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'Must be a mongodb:// or mongodb+srv:// URI'),
    MEDIA_MONGO_DB: z
      .string()
      .regex(/^fitzen_media(_[a-z0-9]+)?$/, 'Must be fitzen_media or fitzen_media_<suffix>')
      .default('fitzen_media'),
    INTERNAL_AUTH_SECRET: SecretSchema,
    MEDIA_ACCESS_SECRET: SecretSchema,
    CORS_ORIGINS: CorsOriginsSchema,
    MEDIA_USER_STORAGE_BYTES: z.coerce.number().int().min(1_048_576).max(5_368_709_120).default(524_288_000),
  })
  .and(MediaEnvSchema)
  .superRefine((env, ctx) => {
    if (env.MEDIA_ACCESS_SECRET === env.INTERNAL_AUTH_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['MEDIA_ACCESS_SECRET'], message: 'Must differ from INTERNAL_AUTH_SECRET' });
    }
    if (env.NODE_ENV === 'production') {
      for (const key of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'] as const) {
        if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'Required' });
      }
    }
  });

export type MediaConfig = z.infer<typeof schema>;

export const INTERNAL_AUDIENCE = 'media-service';
export const MEDIA_ACCESS_ISSUER = 'fitzen-ai-orchestrator';
export const MEDIA_ACCESS_SCOPE = 'media:read';

export function loadConfig(source: NodeJS.ProcessEnv = process.env): MediaConfig {
  return parseEnv(schema, source);
}
