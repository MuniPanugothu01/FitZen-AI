import { inject } from 'vitest';
import { Types } from 'mongoose';
import { connectMongo, signInternalToken } from '@fitzen/backend-shared';
import { createApp } from '../src/app';
import { INTERNAL_AUDIENCE, loadConfig } from '../src/config';
import { registerModels } from '../src/models';
import { captureLogger, testEncryptionKey, testSecret, uniqueSuffix } from '../../../test-support/helpers';

export const FIXED_NOW = new Date('2026-12-10T09:00:00Z');

export async function createProfileHarness() {
  const config = loadConfig({
    NODE_ENV: 'test',
    PROFILE_MONGO_URI: inject('mongoUri'),
    PROFILE_MONGO_DB: `fitzen_profiles_${uniqueSuffix()}`,
    INTERNAL_AUTH_SECRET: testSecret(),
    PROFILE_FIELD_ENCRYPTION_KEY: testEncryptionKey(),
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
  const app = createApp({ config, logger: capture.logger, conn, models, isShuttingDown: () => false, now: () => FIXED_NOW });

  return {
    app,
    conn,
    models,
    config,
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

export type ProfileHarness = Awaited<ReturnType<typeof createProfileHarness>>;
