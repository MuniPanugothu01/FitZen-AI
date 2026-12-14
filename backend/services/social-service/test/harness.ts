import { inject } from 'vitest';
import { Types } from 'mongoose';
import { MediaEnvSchema, connectMongo, createMediaRuntime, parseEnv, signInternalToken } from '@fitzen/backend-shared';
import type { FakeCloudinary } from '../../../test-support/fakeCloudinary';
import { createApp } from '../src/app';
import { INTERNAL_AUDIENCE, loadConfig } from '../src/config';
import { registerModels } from '../src/models';
import { captureLogger, testSecret, uniqueSuffix } from '../../../test-support/helpers';

export async function createSocialHarness(env: Record<string, string> = {}, options: { media?: FakeCloudinary } = {}) {
  const config = loadConfig({
    NODE_ENV: 'test',
    SOCIAL_MONGO_URI: inject('mongoUri'),
    SOCIAL_MONGO_DB: `fitzen_social_${uniqueSuffix()}`,
    INTERNAL_AUTH_SECRET: testSecret(),
    ...env,
  } as NodeJS.ProcessEnv);
  const capture = captureLogger('social-test');
  const conn = await connectMongo({
    uri: config.SOCIAL_MONGO_URI,
    dbName: config.SOCIAL_MONGO_DB,
    appName: 'social-test',
    logger: capture.logger,
  });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));
  const media = options.media
    ? createMediaRuntime(parseEnv(MediaEnvSchema, { NODE_ENV: 'test', ...options.media.env }), conn, capture.logger, {
        fetchImpl: options.media.fetchImpl,
      })
    : null;
  const app = createApp({ config, logger: capture.logger, conn, models, isShuttingDown: () => false, media: media?.manager ?? null });

  return {
    app,
    conn,
    media,
    models,
    logs: capture,
    newUserId: () => new Types.ObjectId().toHexString(),
    internal: (userId?: string, audience = INTERNAL_AUDIENCE) =>
      signInternalToken(config.INTERNAL_AUTH_SECRET, audience, { userId, sessionId: undefined, requestId: 'test-request-0001' }),
    async close() {
      await conn.dropDatabase();
      await conn.close();
    },
  };
}

export type SocialHarness = Awaited<ReturnType<typeof createSocialHarness>>;
