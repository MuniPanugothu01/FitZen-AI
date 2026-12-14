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
import { INTERNAL_AUDIENCE, type SocialConfig } from './config';
import type { SocialModels } from './models';
import { socialRoutes } from './routes';
import { createSocialService } from './socialService';

export type AppDeps = {
  config: SocialConfig;
  logger: Logger;
  conn: Connection;
  models: SocialModels;
  isShuttingDown: () => boolean;
  media?: MediaManager | null;
  now?: () => Date;
};

export function createApp(deps: AppDeps) {
  const { config, logger } = deps;
  const app = express();
  app.set('trust proxy', false);
  applySecurity(app, { corsOrigins: config.CORS_ORIGINS, bodyLimit: '16kb', largeBodyPaths: [ROUTES.social.posts] });
  app.use(requestContext({ trustIncomingIds: true }));
  app.use(requestLogger(logger));
  app.use(healthRouter('social-service', { mongo: () => pingMongo(deps.conn) }, deps.isShuttingDown));

  const service = createSocialService({
    models: deps.models,
    logger,
    postsPerDay: config.SOCIAL_POSTS_PER_DAY,
    media: deps.media,
    now: deps.now,
  });
  app.use(requireInternalAuth({ secret: config.INTERNAL_AUTH_SECRET, audience: INTERNAL_AUDIENCE }));
  app.use(socialRoutes(service));

  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
