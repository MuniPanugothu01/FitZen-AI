import type { Server } from 'node:http';
import {
  closeServer,
  connectMongo,
  createCloudinaryClient,
  createServiceLogger,
  exitAfterFatal,
  mediaRootFolder,
  registerShutdown,
} from '@fitzen/backend-shared';
import { createApp } from './app';
import { loadConfig } from './config';
import { registerMediaModels } from './models';
import { createMediaService, startMediaLibrarySweeper } from './mediaService';

const config = loadConfig();
const logging = createServiceLogger('media-service', config.LOG_LEVEL);
const { logger } = logging;

async function main() {
  const conn = await connectMongo({
    uri: config.MEDIA_MONGO_URI,
    dbName: config.MEDIA_MONGO_DB,
    appName: 'fitzen-media-service',
    logger,
  });
  const models = registerMediaModels(conn);
  await models.Media.init();

  const missing = (['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'] as const).filter((key) => !config[key]);
  if (missing.length) logger.warn({ event: 'media.storage', missing }, 'Cloudinary is not configured; media uploads are disabled');
  const client = missing.length
    ? null
    : createCloudinaryClient(
        {
          cloudName: config.CLOUDINARY_CLOUD_NAME!,
          apiKey: config.CLOUDINARY_API_KEY!,
          apiSecret: config.CLOUDINARY_API_SECRET!,
          timeoutMs: config.CLOUDINARY_TIMEOUT_MS,
        },
        logger,
      );
  const service = createMediaService({
    models,
    client,
    rootFolder: mediaRootFolder(config),
    storageQuotaBytes: config.MEDIA_USER_STORAGE_BYTES,
    logger,
  });
  const sweeper = startMediaLibrarySweeper(service, logger);

  let server: Server | undefined;
  const { isShuttingDown } = registerShutdown(
    logger,
    [
      { name: 'http', run: async () => server && closeServer(server) },
      { name: 'media-sweeper', run: async () => sweeper.stop() },
      { name: 'mongo', run: () => conn.close() },
    ],
    { flushLogs: logging.flushLogs },
  );

  const app = createApp({
    config,
    logger,
    conn,
    models,
    isShuttingDown,
    client,
    rootFolder: mediaRootFolder(config),
    service,
  });
  server = app.listen(config.MEDIA_PORT, config.MEDIA_HOST, () => {
    logger.info({ host: config.MEDIA_HOST, port: config.MEDIA_PORT }, 'media-service listening');
  });
}

main().catch((err: Error) => exitAfterFatal(logging, err, 'media-service failed to start'));
