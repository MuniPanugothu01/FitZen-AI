import express from 'express';
import type { Connection } from 'mongoose';
import type { Redis } from 'ioredis';
import {
  applySecurity,
  errorHandler,
  healthRouter,
  notFoundHandler,
  pingMongo,
  pingRedis,
  requestContext,
  requestLogger,
  requireInternalAuth,
  type Logger,
} from '@fitzen/backend-shared';
import type { QueueProducer } from '@fitzen/backend-shared/queue';
import { INTERNAL_AUDIENCE, type AuthConfig } from './config';
import { createAuthService } from './authService';
import type { AuthModels } from './models';
import { authRoutes, devMailboxRoutes } from './routes';
import type { TokenSettings } from './tokens';

export type AppDeps = {
  config: AuthConfig;
  logger: Logger;
  conn: Connection;
  models: AuthModels;
  redis: Redis;
  producer: QueueProducer;
  tokens: TokenSettings;
  isShuttingDown: () => boolean;
};

export function createApp(deps: AppDeps) {
  const { config, logger } = deps;
  const app = express();
  app.set('trust proxy', false);
  applySecurity(app, { corsOrigins: config.CORS_ORIGINS, bodyLimit: '16kb' });
  app.use(requestContext({ trustIncomingIds: true }));
  app.use(requestLogger(logger));

  app.use(
    healthRouter(
      'auth-service',
      { mongo: () => pingMongo(deps.conn), redis: () => pingRedis(deps.redis) },
      deps.isShuttingDown,
    ),
  );

  // Everything below is reachable only with a gateway-issued internal token.
  app.use(requireInternalAuth({ secret: config.INTERNAL_AUTH_SECRET, audience: INTERNAL_AUDIENCE }));
  app.use(authRoutes(createAuthService(deps)));
  if (config.ENABLE_DEV_MAILBOX && config.NODE_ENV !== 'production') {
    app.use(devMailboxRoutes(deps.models));
  }

  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
