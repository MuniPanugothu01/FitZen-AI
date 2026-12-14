import express from 'express';
import type { Connection } from 'mongoose';
import {
  applySecurity,
  createCacheFromEnv,
  errorHandler,
  healthRouter,
  notFoundHandler,
  pingMongo,
  requestContext,
  requestLogger,
  requireInternalAuth,
  type Logger,
} from '@fitzen/backend-shared';
import { INTERNAL_AUDIENCE, type NutritionConfig } from './config';
import { NO_FOOD_SEARCH, createOffFoodSearch, type FoodSearch } from './foodSearch';
import type { NutritionModels } from './models';
import { createNutritionService } from './nutritionService';
import { nutritionRoutes } from './routes';

export type AppDeps = {
  config: NutritionConfig;
  logger: Logger;
  conn: Connection;
  models: NutritionModels;
  isShuttingDown: () => boolean;
  foodSearch?: FoodSearch;
  now?: () => Date;
};

export function createApp(deps: AppDeps) {
  const { config, logger } = deps;
  const app = express();
  app.set('trust proxy', false);
  applySecurity(app, { corsOrigins: config.CORS_ORIGINS, bodyLimit: '16kb' });
  app.use(requestContext({ trustIncomingIds: true }));
  app.use(requestLogger(logger));
  app.use(healthRouter('nutrition-service', { mongo: () => pingMongo(deps.conn) }, deps.isShuttingDown));

  const foodSearch =
    deps.foodSearch ??
    (config.FOOD_SEARCH_PROVIDER === 'off'
      ? createOffFoodSearch({
          baseUrl: config.OFF_SEARCH_URL,
          userAgent: config.OFF_USER_AGENT,
          timeoutMs: config.FOOD_SEARCH_TIMEOUT_MS,
          perMinute: config.OFF_SEARCHES_PER_MINUTE,
          cache: createCacheFromEnv(config, 'fitzen:nutrition', logger),
          logger,
        })
      : NO_FOOD_SEARCH);

  const service = createNutritionService({
    models: deps.models,
    logger,
    foodSearch,
    entriesPerDay: config.NUTRITION_ENTRIES_PER_DAY,
    now: deps.now,
  });
  app.use(requireInternalAuth({ secret: config.INTERNAL_AUTH_SECRET, audience: INTERNAL_AUDIENCE }));
  app.use(nutritionRoutes(service));

  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
