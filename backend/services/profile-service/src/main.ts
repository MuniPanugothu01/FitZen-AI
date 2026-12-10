import type { Server } from 'node:http';
import { closeServer, connectMongo, createLogger, registerShutdown } from '@fitzen/backend-shared';
import { createApp } from './app';
import { loadConfig } from './config';
import { registerModels } from './models';

const config = loadConfig();
const logger = createLogger('profile-service', config.LOG_LEVEL);

async function main() {
  const conn = await connectMongo({
    uri: config.PROFILE_MONGO_URI,
    dbName: config.PROFILE_MONGO_DB,
    appName: 'fitzen-profile-service',
    logger,
  });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));

  let server: Server | undefined;
  const { isShuttingDown } = registerShutdown(logger, [
    { name: 'http', run: async () => server && closeServer(server) },
    { name: 'mongo', run: () => conn.close() },
  ]);

  const app = createApp({ config, logger, conn, models, isShuttingDown });
  server = app.listen(config.PROFILE_PORT, config.PROFILE_HOST, () => {
    logger.info({ host: config.PROFILE_HOST, port: config.PROFILE_PORT }, 'profile-service listening');
  });
}

main().catch((err: Error) => {
  logger.fatal({ errName: err.name, errMessage: err.message }, 'profile-service failed to start');
  process.exit(1);
});
