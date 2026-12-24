import { inject } from 'vitest';
import type { Server } from 'node:http';
import { connectMongo, createRedis, signInternalToken } from '@fitzen/backend-shared';
import { QueueProducer, createQueueWorker } from '@fitzen/backend-shared/queue';
import { createApp } from '../src/app';
import { AUTH_QUEUE, INTERNAL_AUDIENCE, loadConfig } from '../src/config';
import { DevMailboxAdapter } from '../src/email';
import { registerModels } from '../src/models';
import { authJobHandlers } from '../src/processors';
import { importTokenKeys } from '../src/tokens';
import { captureLogger, TEST_UPSTASH_ENV, testKeys, testSecret, uniqueSuffix } from '../../../test-support/helpers';

export async function createAuthHarness(overrides: Record<string, string> = {}) {
  const keys = testKeys();
  const suffix = uniqueSuffix();
  const env = {
    NODE_ENV: 'test',
    LOG_LEVEL: 'info',
    AUTH_MONGO_URI: inject('mongoUri'),
    AUTH_MONGO_DB: `fitzen_auth_${suffix}`,
    ...TEST_UPSTASH_ENV,
    JWT_PRIVATE_KEY: keys.privatePem,
    JWT_PUBLIC_KEY: keys.publicPem,
    INTERNAL_AUTH_SECRET: testSecret(),
    OTP_HASH_SECRET: testSecret(),
    ENABLE_DEV_MAILBOX: 'true',
    GOOGLE_WEB_CLIENT_ID: 'test-web-client.apps.googleusercontent.com',
    ...overrides,
  };
  const config = loadConfig(env as NodeJS.ProcessEnv);
  const capture = captureLogger('auth-test');
  const { logger } = capture;

  const conn = await connectMongo({ uri: config.AUTH_MONGO_URI, dbName: config.AUTH_MONGO_DB, appName: 'auth-test', logger });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));

  const redis = createRedis(config, { logger, name: 'auth-test' });
  const queueRedis = createRedis(config, { logger, name: 'auth-test-producer' });
  const workerRedis = createRedis(config, { logger, name: 'auth-test-worker' });
  await redis.flushdb();

  const producer = new QueueProducer(AUTH_QUEUE, queueRedis, logger);
  const worker = createQueueWorker({
    queueName: AUTH_QUEUE,
    connection: workerRedis,
    logger,
    handlers: authJobHandlers({ config, models, email: new DevMailboxAdapter(models), logger }),
  });

  const tokenKeys = await importTokenKeys(config.JWT_PRIVATE_KEY, config.JWT_PUBLIC_KEY);
  const tokens = {
    keys: tokenKeys,
    issuer: config.JWT_ISSUER,
    audience: config.JWT_AUDIENCE,
    accessTtlSec: config.ACCESS_TOKEN_TTL_SEC,
    refreshTtlDays: config.REFRESH_TOKEN_TTL_DAYS,
  };
  const app = createApp({ config, logger, conn, models, redis, producer, tokens, isShuttingDown: () => false });

  /** Internal token as the gateway would mint it. */
  const internal = (userId?: string, sessionId?: string, audience = INTERNAL_AUDIENCE, secret = config.INTERNAL_AUTH_SECRET) =>
    signInternalToken(secret, audience, { userId, sessionId, requestId: 'test-request-0001' });

  return {
    app,
    config,
    models,
    redis,
    producer,
    worker,
    tokens,
    logs: capture,
    internal,
    listen(): Promise<{ server: Server; url: string }> {
      return new Promise((resolve) => {
        const server = app.listen(0, '127.0.0.1', () => {
          const address = server.address();
          const port = typeof address === 'object' && address ? address.port : 0;
          resolve({ server, url: `http://127.0.0.1:${port}` });
        });
      });
    },
    async close() {
      await worker.close();
      await producer.queue.obliterate({ force: true }).catch(() => undefined);
      await producer.close();
      await conn.dropDatabase();
      await conn.close();
      await Promise.all([redis.quit(), queueRedis.quit(), workerRedis.quit()]);
    },
  };
}

export type AuthHarness = Awaited<ReturnType<typeof createAuthHarness>>;
