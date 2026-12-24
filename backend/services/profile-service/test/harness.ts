import { inject } from 'vitest';
import { Types } from 'mongoose';
import { MediaEnvSchema, connectMongo, createMediaRuntime, parseEnv, signInternalToken, signServiceToken } from '@fitzen/backend-shared';
import type { FakeCloudinary } from '../../../test-support/fakeCloudinary';
import { createApp } from '../src/app';
import { AI_CONTEXT_AUTH, INTERNAL_AUDIENCE, loadConfig } from '../src/config';
import { registerModels } from '../src/models';
import { captureLogger, testEncryptionKey, testSecret, uniqueSuffix } from '../../../test-support/helpers';

export const FIXED_NOW = new Date('2026-12-10T09:00:00Z');

export async function createProfileHarness(options: { media?: FakeCloudinary } = {}) {
  const config = loadConfig({
    NODE_ENV: 'test',
    PROFILE_MONGO_URI: inject('mongoUri'),
    PROFILE_MONGO_DB: `fitzen_profiles_${uniqueSuffix()}`,
    INTERNAL_AUTH_SECRET: testSecret(),
    PROFILE_FIELD_ENCRYPTION_KEY: testEncryptionKey(),
    AI_CONTEXT_SECRET: testSecret(),
    GOOGLE_WEB_CLIENT_ID: 'test-web-client.apps.googleusercontent.com',
  } as NodeJS.ProcessEnv);
  const capture = captureLogger('profile-test');
  const conn = await connectMongo({
    uri: config.PROFILE_MONGO_URI,
    dbName: config.PROFILE_MONGO_DB,
    appName: 'profile-test',
    logger: capture.logger,
  });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));
  const media = options.media
    ? createMediaRuntime(parseEnv(MediaEnvSchema, { NODE_ENV: 'test', ...options.media.env }), conn, capture.logger, {
        fetchImpl: options.media.fetchImpl,
      })
    : null;
  const app = createApp({
    config,
    logger: capture.logger,
    conn,
    models,
    isShuttingDown: () => false,
    now: () => FIXED_NOW,
    media: media?.manager ?? null,
  });

  return {
    app,
    conn,
    media,
    models,
    config,
    logs: capture,
    newUserId: () => new Types.ObjectId().toHexString(),
    internal: (userId?: string, audience = INTERNAL_AUDIENCE) =>
      signInternalToken(config.INTERNAL_AUTH_SECRET, audience, { userId, sessionId: undefined, requestId: 'test-request-0001' }),
    service: (userId: string, overrides: Partial<{ secret: string; issuer: string; scope: string }> = {}) =>
      signServiceToken(overrides.secret ?? config.AI_CONTEXT_SECRET!, {
        ...AI_CONTEXT_AUTH,
        ...(overrides.issuer ? { issuer: overrides.issuer } : {}),
        ...(overrides.scope ? { scope: overrides.scope } : {}),
        userId,
        requestId: 'test-request-0002',
      }),
    async close() {
      await conn.dropDatabase();
      await conn.close();
    },
  };
}

export type ProfileHarness = Awaited<ReturnType<typeof createProfileHarness>>;
