import express, { type RequestHandler } from 'express';
import type { RedisClient } from '@fitzen/backend-shared';
import {
  applySecurity,
  errorHandler,
  getContext,
  healthRouter,
  INTERNAL_AUTH_HEADER,
  jsonBody,
  notFoundHandler,
  pingRedis,
  rateLimiter,
  requestContext,
  SERVICE_AUTH_HEADER,
  requestLogger,
  type Logger,
} from '@fitzen/backend-shared';
import type { GatewayConfig } from './config';
import { requireAccessToken, type AccessTokenVerifier } from './accessToken';
import { forwardTo, type UpstreamTarget } from './proxy';
import { LARGE_BODY_PATHS, ROUTE_TABLE, type Upstream } from './routeTable';

export type GatewayDeps = {
  config: GatewayConfig;
  logger: Logger;
  redis: RedisClient;
  verifier: AccessTokenVerifier;
  isShuttingDown: () => boolean;
};

/** Removes identity headers a client might try to inject. */
const stripSpoofableHeaders: RequestHandler = (req, _res, next) => {
  for (const name of Object.keys(req.headers)) {
    if (
      name.startsWith('x-internal-') ||
      name === INTERNAL_AUTH_HEADER ||
      name === SERVICE_AUTH_HEADER ||
      name === 'x-user-id' ||
      name === 'x-session-id'
    ) {
      delete req.headers[name];
    }
  }
  next();
};

async function upstreamReady(baseUrl: string) {
  const response = await fetch(new URL('/health/ready', baseUrl), { signal: AbortSignal.timeout(1_500) });
  if (!response.ok) throw new Error(`upstream not ready: ${response.status}`);
}

/**
 * The gateway authenticates, rate-limits and forwards. It holds no business
 * rules and no database connection.
 */
export function createGatewayApp(deps: GatewayDeps) {
  const { config, logger, redis } = deps;
  const app = express();
  app.set('trust proxy', config.TRUST_PROXY_HOPS > 0 ? config.TRUST_PROXY_HOPS : false);
  applySecurity(app, { corsOrigins: config.CORS_ORIGINS, bodyLimit: '100kb', largeBodyPaths: LARGE_BODY_PATHS });
  app.use(requestContext({ trustIncomingIds: false }));
  app.use(requestLogger(logger));
  app.use(stripSpoofableHeaders);

  app.use(
    healthRouter(
      'gateway',
      {
        redis: () => pingRedis(redis),
        auth: () => upstreamReady(config.AUTH_SERVICE_URL),
        profile: () => upstreamReady(config.PROFILE_SERVICE_URL),
      },
      deps.isShuttingDown,
    ),
  );

  const ipLimiter = rateLimiter({
    redis,
    logger,
    name: 'gw-ip',
    limit: config.RATE_LIMIT_IP_PER_MIN,
    windowSec: 60,
    key: (req) => req.ip ?? null,
  });
  const sensitiveLimiter = rateLimiter({
    redis,
    logger,
    name: 'gw-auth-ip',
    limit: config.RATE_LIMIT_AUTH_IP_PER_MIN,
    windowSec: 60,
    key: (req) => req.ip ?? null,
  });
  const userLimiter = rateLimiter({
    redis,
    logger,
    name: 'gw-user',
    limit: config.RATE_LIMIT_USER_PER_MIN,
    windowSec: 60,
    key: (_req, res) => getContext(res).userId ?? null,
  });

  const authenticate = requireAccessToken(deps.verifier, redis, logger);
  const targets: Record<Upstream, UpstreamTarget> = {
    auth: { name: 'auth-service', baseUrl: config.AUTH_SERVICE_URL, audience: 'auth-service' },
    profile: { name: 'profile-service', baseUrl: config.PROFILE_SERVICE_URL, audience: 'profile-service' },
    ai: { name: 'ai-orchestrator', baseUrl: config.AI_ORCHESTRATOR_URL, audience: 'ai-orchestrator' },
    social: { name: 'social-service', baseUrl: config.SOCIAL_SERVICE_URL, audience: 'social-service' },
    nutrition: { name: 'nutrition-service', baseUrl: config.NUTRITION_SERVICE_URL, audience: 'nutrition-service' },
  };
  const devRoutesEnabled = config.ENABLE_DEV_ROUTES && config.NODE_ENV !== 'production';

  app.use('/v1', ipLimiter);
  for (const route of ROUTE_TABLE) {
    if (route.devOnly && !devRoutesEnabled) continue;
    const chain: RequestHandler[] = [];
    if (route.sensitive) chain.push(sensitiveLimiter);
    if (route.auth) chain.push(authenticate, userLimiter);
    if (route.auth && route.bodyLimit) chain.push(jsonBody(route.bodyLimit));
    chain.push(
      forwardTo(targets[route.upstream], {
        internalSecret: config.INTERNAL_AUTH_SECRET,
        timeoutMs: Math.max(route.timeoutMs ?? 0, config.UPSTREAM_TIMEOUT_MS),
        logger,
      }),
    );
    const method = route.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
    app[method](route.path, ...chain);
  }

  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
