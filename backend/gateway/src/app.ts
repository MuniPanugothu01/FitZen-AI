import express from 'express';
import type { GatewayDeps } from './types/gateway.types';
import { createGatewayLimiters } from './middlewares/rate-limit.middleware';
import { requestIdMiddleware } from './middlewares/request-id.middleware';
import { requestLoggerMiddleware } from './middlewares/request-logger.middleware';
import { errorHandlerMiddleware } from './middlewares/error-handler.middleware';
import { notFoundMiddleware } from './middlewares/not-found.middleware';
import { applyGatewaySecurity, stripSpoofableHeaders } from './middlewares/security.middleware';
import { validateJsonObjectBody } from './middlewares/validation.middleware';
import { LARGE_BODY_PATHS, registerGatewayRoutes } from './routes';
import { registerHealthRoutes } from './routes/health.routes';

export type { GatewayDeps } from './types/gateway.types';

/**
 * The gateway authenticates, rate-limits and forwards. It holds no business
 * rules and no database connection.
 */
export function createGatewayApp(deps: GatewayDeps) {
  const { config, logger, redis } = deps;
  const app = express();
  app.set('trust proxy', config.TRUST_PROXY_HOPS > 0 ? config.TRUST_PROXY_HOPS : false);
  applyGatewaySecurity(app, config, LARGE_BODY_PATHS);
  app.use(requestIdMiddleware);
  app.use(requestLoggerMiddleware(logger));
  app.use(stripSpoofableHeaders);
  registerHealthRoutes(app, config, redis, deps.isShuttingDown);

  const limiters = createGatewayLimiters(config, redis, logger);
  app.use('/v1', limiters.ip);
  app.use('/v1', validateJsonObjectBody);
  registerGatewayRoutes(app, {
    config,
    logger,
    redis,
    verifier: deps.verifier,
    sensitiveLimiter: limiters.sensitive,
    userLimiter: limiters.user,
  });

  app.use(notFoundMiddleware);
  app.use(errorHandlerMiddleware(logger));
  return app;
}
