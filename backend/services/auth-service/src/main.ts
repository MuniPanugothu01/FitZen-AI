import {
  closeServer,
  connectMongo,
  createRedis,
  createServiceLogger,
  exitAfterFatal,
  registerShutdown,
} from '@fitzen/backend-shared';
import { QueueProducer } from '@fitzen/backend-shared/queue';
import type { Server } from 'node:http';
import { createApp } from './app';
import { AUTH_QUEUE, loadConfig } from './config';
import { getDummyHash } from './crypto';
import { registerModels } from './models';
import { importTokenKeys } from './tokens';

const config = loadConfig();
const logging = createServiceLogger('auth-service', config.LOG_LEVEL);
const { logger } = logging;

async function main() {
  const conn = await connectMongo({
    uri: config.AUTH_MONGO_URI,
    dbName: config.AUTH_MONGO_DB,
    appName: 'fitzen-auth-service',
    logger,
  });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));

  const redis = createRedis(config.REDIS_URL, {
    role: 'command',
    logger,
    name: 'auth-service',
    requireTls: config.REDIS_REQUIRE_TLS,
  });
  const queueRedis = createRedis(config.REDIS_URL, {
    role: 'worker',
    logger,
    name: 'auth-service-producer',
    requireTls: config.REDIS_REQUIRE_TLS,
  });
  const producer = new QueueProducer(AUTH_QUEUE, queueRedis, logger);
  const keys = await importTokenKeys(config.JWT_PRIVATE_KEY, config.JWT_PUBLIC_KEY);
  await getDummyHash();

  let server: Server | undefined;
  const { isShuttingDown } = registerShutdown(logger, [
    { name: 'http', run: async () => server && closeServer(server) },
    { name: 'queue-producer', run: () => producer.close() },
    { name: 'redis', run: async () => { await redis.quit(); await queueRedis.quit(); } },
    { name: 'mongo', run: () => conn.close() },
  ], { flushLogs: logging.flushLogs });

  const app = createApp({
    config,
    logger,
    conn,
    models,
    redis,
    producer,
    tokens: {
      keys,
      issuer: config.JWT_ISSUER,
      audience: config.JWT_AUDIENCE,
      accessTtlSec: config.ACCESS_TOKEN_TTL_SEC,
      refreshTtlDays: config.REFRESH_TOKEN_TTL_DAYS,
    },
    isShuttingDown,
  });

  server = app.listen(config.AUTH_PORT, config.AUTH_HOST, () => {
    logger.info({ host: config.AUTH_HOST, port: config.AUTH_PORT, emailProvider: config.EMAIL_PROVIDER }, 'auth-service listening');
  });
}

main().catch((err: Error) => exitAfterFatal(logging, err, 'auth-service failed to start'));
