import express from 'express';
import type { Connection } from 'mongoose';
import { ROUTES } from '@fitzen/contracts';
import {
  applySecurity,
  errorHandler,
  healthRouter,
  notFoundHandler,
  pingMongo,
  requestContext,
  requestLogger,
  requireInternalAuth,
  type Logger,
  type MediaManager,
} from '@fitzen/backend-shared';
import { INTERNAL_AUDIENCE, type ProfileConfig } from './config';
import { createFieldCrypto } from './fieldCrypto';
import type { ProfileModels } from './models';
import { internalRoutes } from './internalRoutes';
import { createProfileService } from './profileService';
import { profileRoutes } from './routes';

export type AppDeps = {
  config: ProfileConfig;
  logger: Logger;
  conn: Connection;
  models: ProfileModels;
  isShuttingDown: () => boolean;
  media?: MediaManager | null;
  now?: () => Date;
};

export function createApp(deps: AppDeps) {
  const { config, logger } = deps;
  const app = express();
  app.set('trust proxy', false);
  applySecurity(app, { corsOrigins: config.CORS_ORIGINS, bodyLimit: '32kb', largeBodyPaths: [ROUTES.profile.avatar] });
  app.use(requestContext({ trustIncomingIds: true }));
  app.use(requestLogger(logger));
  app.use(healthRouter('profile-service', { mongo: () => pingMongo(deps.conn) }, deps.isShuttingDown));

  const service = createProfileService({
    models: deps.models,
    crypto: createFieldCrypto(config.PROFILE_FIELD_ENCRYPTION_KEY),
    logger,
    media: deps.media,
    now: deps.now,
    googleWebClientId: config.GOOGLE_WEB_CLIENT_ID,
  });
  if (config.AI_CONTEXT_SECRET) app.use(internalRoutes(service, config.AI_CONTEXT_SECRET));

  app.use(requireInternalAuth({ secret: config.INTERNAL_AUTH_SECRET, audience: INTERNAL_AUDIENCE }));
  app.use(profileRoutes(service));

  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
