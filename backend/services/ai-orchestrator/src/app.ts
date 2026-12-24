import express from 'express';
import type { Connection } from 'mongoose';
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
  type RedisClient,
} from '@fitzen/backend-shared';
import { INTERNAL_AUDIENCE, type AiConfig } from './config';
import { foodRoutes, helpRoutes, planRoutes } from './routes';
import type { FoodPhotoService } from './foodPhotoService';
import type { FoodService } from './foodService';
import type { HelpService } from './helpService';
import type { PlanService } from './planService';

export type AppDeps = {
  config: AiConfig;
  logger: Logger;
  conn: Connection;
  redis: RedisClient;
  planService: PlanService;
  foodService: FoodService;
  foodPhotoService: FoodPhotoService;
  helpService: HelpService;
  isShuttingDown: () => boolean;
};

/** Reachable only through the gateway (internal token required for every /v1 route). */
export function createApp(deps: AppDeps) {
  const { config, logger } = deps;
  const app = express();
  app.set('trust proxy', false);
  applySecurity(app, { corsOrigins: config.CORS_ORIGINS, bodyLimit: '8kb' });
  app.use(requestContext({ trustIncomingIds: true }));
  app.use(requestLogger(logger));
  app.use(
    healthRouter('ai-orchestrator', { mongo: () => pingMongo(deps.conn), redis: () => pingRedis(deps.redis) }, deps.isShuttingDown),
  );
  app.use(requireInternalAuth({ secret: config.INTERNAL_AUTH_SECRET, audience: INTERNAL_AUDIENCE }));
  app.use(planRoutes(deps.planService));
  app.use(foodRoutes(deps.foodService, deps.foodPhotoService));
  app.use(helpRoutes(deps.helpService));
  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
