import type { Server } from 'node:http';
import { closeServer, connectMongo, createServiceLogger, exitAfterFatal, registerShutdown } from '@fitzen/backend-shared';
import { createApp } from './app';
import { loadConfig } from './config';
import { registerModels } from './models';

const config = loadConfig();
const logging = createServiceLogger('nutrition-service', config.LOG_LEVEL);
const { logger } = logging;

async function main() {
  const conn = await connectMongo({
    uri: config.NUTRITION_MONGO_URI,
    dbName: config.NUTRITION_MONGO_DB,
    appName: 'fitzen-nutrition-service',
    logger,
  });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));

  let server: Server | undefined;
  const { isShuttingDown } = registerShutdown(logger, [
    { name: 'http', run: async () => server && closeServer(server) },
    { name: 'mongo', run: () => conn.close() },
  ], { flushLogs: logging.flushLogs });

  const app = createApp({ config, logger, conn, models, isShuttingDown });
  server = app.listen(config.NUTRITION_PORT, config.NUTRITION_HOST, () => {
    logger.info({ host: config.NUTRITION_HOST, port: config.NUTRITION_PORT }, 'nutrition-service listening');
  });
}

main().catch((err: Error) => exitAfterFatal(logging, err, 'nutrition-service failed to start'));
