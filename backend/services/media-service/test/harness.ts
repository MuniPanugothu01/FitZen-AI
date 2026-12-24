import { inject } from 'vitest';
import { Types } from 'mongoose';
import {
  connectMongo,
  createCloudinaryClient,
  mediaRootFolder,
  parseEnv,
  MediaEnvSchema,
  signInternalToken,
  signServiceToken,
} from '@fitzen/backend-shared';
import type { FakeCloudinary } from '../../../test-support/fakeCloudinary';
import { createApp } from '../src/app';
import { INTERNAL_AUDIENCE, loadConfig, MEDIA_ACCESS_ISSUER, MEDIA_ACCESS_SCOPE } from '../src/config';
import { registerMediaModels } from '../src/models';
import { captureLogger, testSecret, uniqueSuffix } from '../../../test-support/helpers';

export async function createMediaHarness(
  env: Record<string, string> = {},
  options: { media?: FakeCloudinary; now?: () => Date } = {},
) {
  const accessSecret = testSecret();
  const config = loadConfig({
    NODE_ENV: 'test',
    MEDIA_MONGO_URI: inject('mongoUri'),
    MEDIA_MONGO_DB: `fitzen_media_${uniqueSuffix()}`,
    INTERNAL_AUTH_SECRET: testSecret(),
    MEDIA_ACCESS_SECRET: accessSecret,
    ...(options.media?.env ?? {
      CLOUDINARY_CLOUD_NAME: 'fitzen-test',
      CLOUDINARY_API_KEY: '123456789012345',
      CLOUDINARY_API_SECRET: 'test-cloudinary-secret',
      CLOUDINARY_UPLOAD_FOLDER: 'fitzen-test',
    }),
    ...env,
  } as NodeJS.ProcessEnv);
  const capture = captureLogger('media-test');
  const conn = await connectMongo({
    uri: config.MEDIA_MONGO_URI,
    dbName: config.MEDIA_MONGO_DB,
    appName: 'media-test',
    logger: capture.logger,
  });
  const models = registerMediaModels(conn);
  await models.Media.init();
  const mediaEnv = parseEnv(MediaEnvSchema, { NODE_ENV: 'test', ...options.media?.env });
  const client = options.media
    ? createCloudinaryClient({ ...options.media.config, fetchImpl: options.media.fetchImpl }, capture.logger)
    : null;
  const app = createApp({
    config,
    logger: capture.logger,
    conn,
    models,
    isShuttingDown: () => false,
    client,
    rootFolder: mediaRootFolder(mediaEnv),
    now: options.now,
  });

  return {
    app,
    conn,
    models,
    logs: capture,
    config,
    newUserId: () => new Types.ObjectId().toHexString(),
    internal: (userId?: string, audience = INTERNAL_AUDIENCE) =>
      signInternalToken(config.INTERNAL_AUTH_SECRET, audience, { userId, sessionId: undefined, requestId: 'test-request-0001' }),
    serviceToken: (userId: string, scope = MEDIA_ACCESS_SCOPE) =>
      signServiceToken(config.MEDIA_ACCESS_SECRET, {
        issuer: MEDIA_ACCESS_ISSUER,
        audience: INTERNAL_AUDIENCE,
        scope,
        userId,
        requestId: 'test-request-0001',
      }),
    async close() {
      await conn.dropDatabase();
      await conn.close();
    },
  };
}

export type MediaHarness = Awaited<ReturnType<typeof createMediaHarness>>;
