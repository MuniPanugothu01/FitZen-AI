import type { Server } from 'node:http';
import { AI_PLAN_QUEUE } from '@fitzen/contracts';
import {
  MediaEnvSchema,
  closeServer,
  connectMongo,
  createMediaRuntime,
  createRedis,
  createServiceLogger,
  exitAfterFatal,
  parseEnv,
  registerShutdown,
  startMediaSweeper,
} from '@fitzen/backend-shared';
import { QueueProducer } from '@fitzen/backend-shared/queue';
import { createApp } from './app';
import { loadConfig } from './config';
import { registerModels } from './models';
import { startPlanRequestRelay } from './planRequestRelay';

const config = loadConfig();
const mediaEnv = parseEnv(MediaEnvSchema);
const logging = createServiceLogger('profile-service', config.LOG_LEVEL);
const { logger } = logging;

async function main() {
  const conn = await connectMongo({
    uri: config.PROFILE_MONGO_URI,
    dbName: config.PROFILE_MONGO_DB,
    appName: 'fitzen-profile-service',
    logger,
  });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));
  const media = createMediaRuntime(mediaEnv, conn, logger);
  const sweeper = media ? startMediaSweeper(media.manager, logger) : undefined;

  let relay: { stop: () => Promise<void> } | undefined;
  let producer: QueueProducer | undefined;
  let redis: ReturnType<typeof createRedis> | undefined;
  if (config.AI_PLAN_ENQUEUE_ENABLED && config.REDIS_URL) {
    redis = createRedis(config.REDIS_URL, {
      role: 'command',
      logger,
      name: 'profile-plan-relay',
      requireTls: config.REDIS_REQUIRE_TLS,
    });
    producer = new QueueProducer(AI_PLAN_QUEUE, redis, logger);
    relay = startPlanRequestRelay({ models, producer, logger, intervalMs: config.PLAN_RELAY_INTERVAL_MS });
  }

  let server: Server | undefined;
  const { isShuttingDown } = registerShutdown(
    logger,
    [
      { name: 'http', run: async () => server && closeServer(server) },
      { name: 'media-sweeper', run: async () => sweeper?.stop() },
      { name: 'plan-relay', run: async () => relay?.stop() },
      { name: 'queue', run: async () => producer?.close() },
      { name: 'redis', run: async () => { await redis?.quit(); } },
      { name: 'mongo', run: () => conn.close() },
    ],
    { flushLogs: logging.flushLogs },
  );

  const app = createApp({ config, logger, conn, models, isShuttingDown, media: media?.manager ?? null });
  server = app.listen(config.PROFILE_PORT, config.PROFILE_HOST, () => {
    logger.info(
      { host: config.PROFILE_HOST, port: config.PROFILE_PORT, planRelay: Boolean(relay), aiContextRoute: Boolean(config.AI_CONTEXT_SECRET) },
      'profile-service listening',
    );
  });
}

main().catch((err: Error) => exitAfterFatal(logging, err, 'profile-service failed to start'));
