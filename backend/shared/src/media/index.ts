import type { Connection } from 'mongoose';
import { z } from 'zod';
import { ConfigError } from '../env';
import type { Logger } from '../logger';
import { createCloudinaryClient, type CloudinaryClient } from './cloudinary';
import { createMediaManager, registerMediaAssetModel, type MediaManager } from './manager';

export * from './cloudinary';
export * from './policy';
export * from './manager';

/**
 * Media storage settings. Cloudinary credentials are backend-only and never
 * logged; error messages name variables, never values.
 */
export const MediaEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    /** `mongo` keeps the legacy in-database storage (local development only). */
    MEDIA_STORAGE: z.enum(['cloudinary', 'mongo']).default('cloudinary'),
    CLOUDINARY_CLOUD_NAME: z.string().regex(/^[a-z0-9_-]{1,64}$/i).optional(),
    CLOUDINARY_API_KEY: z.string().regex(/^\d{6,32}$/).optional(),
    CLOUDINARY_API_SECRET: z.string().min(10).optional(),
    CLOUDINARY_ROOT_FOLDER: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,40}$/).default('fitzen'),
    CLOUDINARY_UPLOAD_FOLDER: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,40}$/).optional(),
    CLOUDINARY_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(20_000),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.MEDIA_STORAGE !== 'cloudinary') {
      ctx.addIssue({ code: 'custom', path: ['MEDIA_STORAGE'], message: 'Must be cloudinary in production' });
    }
  });
export type MediaEnv = z.infer<typeof MediaEnvSchema>;

export type MediaRuntime = { manager: MediaManager; client: CloudinaryClient } | null;

/**
 * Builds the media manager, or null when this environment stores media in
 * MongoDB. Missing Cloudinary credentials fail startup in production and
 * fall back to MongoDB (with a warning) elsewhere.
 */
export function createMediaRuntime(
  env: MediaEnv,
  conn: Connection,
  logger: Logger,
  deps: { fetchImpl?: typeof fetch } = {},
): MediaRuntime {
  if (env.MEDIA_STORAGE === 'mongo') {
    logger.info({ event: 'media.storage', storage: 'mongo' }, 'media stored in MongoDB');
    return null;
  }
  const missing = (['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'] as const).filter((k) => !env[k]);
  if (missing.length) {
    if (env.NODE_ENV === 'production') throw new ConfigError(`Invalid configuration:\n${missing.map((k) => `  - ${k}: Required`).join('\n')}`);
    logger.warn({ event: 'media.storage', storage: 'mongo', missing }, 'Cloudinary not configured; media stored in MongoDB');
    return null;
  }
  const client = createCloudinaryClient(
    {
      cloudName: env.CLOUDINARY_CLOUD_NAME!,
      apiKey: env.CLOUDINARY_API_KEY!,
      apiSecret: env.CLOUDINARY_API_SECRET!,
      timeoutMs: env.CLOUDINARY_TIMEOUT_MS,
      fetchImpl: deps.fetchImpl,
    },
    logger,
  );
  const manager = createMediaManager({ model: registerMediaAssetModel(conn), client, rootFolder: env.CLOUDINARY_ROOT_FOLDER, logger });
  logger.info({ event: 'media.storage', storage: 'cloudinary', rootFolder: env.CLOUDINARY_ROOT_FOLDER }, 'media stored in Cloudinary');
  return { manager, client };
}

export function mediaRootFolder(env: Pick<MediaEnv, 'CLOUDINARY_ROOT_FOLDER' | 'CLOUDINARY_UPLOAD_FOLDER'>) {
  return env.CLOUDINARY_UPLOAD_FOLDER ?? env.CLOUDINARY_ROOT_FOLDER;
}
