import type { Server } from 'node:http';
import {
  MediaEnvSchema,
  closeServer,
  connectMongo,
  createMediaRuntime,
  createServiceLogger,
  exitAfterFatal,
  parseEnv,
  registerShutdown,
  startMediaSweeper,
} from '@fitzen/backend-shared';
import { createApp } from './app';
import { loadConfig } from './config';
import { registerModels } from './models';

const config = loadConfig();
const mediaEnv = parseEnv(MediaEnvSchema);
const logging = createServiceLogger('social-service', config.LOG_LEVEL);
const { logger } = logging;

async function main() {
  const conn = await connectMongo({
    uri: config.SOCIAL_MONGO_URI,
    dbName: config.SOCIAL_MONGO_DB,
    appName: 'fitzen-social-service',
    logger,
  });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));
  const media = createMediaRuntime(mediaEnv, conn, logger);
  const sweeper = media ? startMediaSweeper(media.manager, logger) : undefined;

  let server: Server | undefined;
  const { isShuttingDown } = registerShutdown(
    logger,
    [
      { name: 'http', run: async () => server && closeServer(server) },
      { name: 'media-sweeper', run: async () => sweeper?.stop() },
      { name: 'mongo', run: () => conn.close() },
    ],
    { flushLogs: logging.flushLogs },
  );

  const app = createApp({ config, logger, conn, models, isShuttingDown, media: media?.manager ?? null });
  server = app.listen(config.SOCIAL_PORT, config.SOCIAL_HOST, () => {
    logger.info({ host: config.SOCIAL_HOST, port: config.SOCIAL_PORT }, 'social-service listening');
  });
}

main().catch((err: Error) => exitAfterFatal(logging, err, 'social-service failed to start'));
