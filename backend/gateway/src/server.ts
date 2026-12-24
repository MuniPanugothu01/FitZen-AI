import type { Server } from 'node:http';
import { closeServer, exitAfterFatal, registerShutdown } from '@fitzen/backend-shared';
import { createGatewayApp } from './app';
import { loadConfig } from './config';
import { createGatewayLogger } from './lib/logger/logger';
import { createGatewayRedis } from './lib/redis/redis.client';
import { createVerifier } from './lib/security/token-verifier';

const config = loadConfig();
const logging = createGatewayLogger(config.LOG_LEVEL);
const { logger } = logging;

async function main() {
  const redis = createGatewayRedis(config, logger);
  const verifier = await createVerifier(config.JWT_PUBLIC_KEY, config.JWT_ISSUER, config.JWT_AUDIENCE);

  let server: Server | undefined;
  const { isShuttingDown } = registerShutdown(logger, [
    { name: 'http', run: async () => server && closeServer(server) },
    { name: 'redis', run: () => redis.quit() },
  ], { flushLogs: logging.flushLogs });

  const app = createGatewayApp({ config, logger, redis, verifier, isShuttingDown });
  server = app.listen(config.GATEWAY_PORT, config.GATEWAY_HOST, () => {
    logger.info(
      {
        host: config.GATEWAY_HOST,
        port: config.GATEWAY_PORT,
        authUpstream: config.AUTH_SERVICE_URL,
        profileUpstream: config.PROFILE_SERVICE_URL,
        devRoutes: config.ENABLE_DEV_ROUTES && config.NODE_ENV !== 'production',
      },
      'gateway listening',
    );
  });
}

main().catch((err: Error) => exitAfterFatal(logging, err, 'gateway failed to start'));
