import express from 'express';
import type { Connection } from 'mongoose';
import {
  applySecurity,
  errorHandler,
  healthRouter,
  notFoundHandler,
  pingMongo,
  requestContext,
  requestLogger,
  requireInternalAuth,
  type CloudinaryClient,
  type Logger,
} from '@fitzen/backend-shared';
import { INTERNAL_AUDIENCE, type MediaConfig } from './config';
import type { MediaModels } from './models';
import { createMediaService, type MediaService } from './mediaService';
import { internalMediaRoutes, mediaRoutes } from './routes';

export type AppDeps = {
  config: MediaConfig;
  logger: Logger;
  conn: Connection;
  models: MediaModels;
  isShuttingDown: () => boolean;
  client: CloudinaryClient | null;
  rootFolder: string;
  now?: () => Date;
  service?: MediaService;
};

export function createApp(deps: AppDeps) {
  const { config, logger } = deps;
  const app = express();
  app.set('trust proxy', false);
  applySecurity(app, { corsOrigins: config.CORS_ORIGINS, bodyLimit: '16kb' });
  app.use(requestContext({ trustIncomingIds: true }));
  app.use(requestLogger(logger));
  app.use(healthRouter('media-service', { mongo: () => pingMongo(deps.conn) }, deps.isShuttingDown));

  const service =
    deps.service ??
    createMediaService({
      models: deps.models,
      client: deps.client,
      rootFolder: deps.rootFolder,
      storageQuotaBytes: config.MEDIA_USER_STORAGE_BYTES,
      logger,
      now: deps.now,
    });
  app.use(internalMediaRoutes(service, config));
  app.use(requireInternalAuth({ secret: config.INTERNAL_AUTH_SECRET, audience: INTERNAL_AUDIENCE }));
  app.use(mediaRoutes(service));

  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
