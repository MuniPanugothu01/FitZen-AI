import type { Express, RequestHandler } from 'express';
import { jsonBody, type Logger } from '@fitzen/backend-shared';
import type { GatewayConfig } from '../config';
import { forwardTo } from '../lib/http/service-request';
import { requireAccessToken } from '../middlewares/authentication.middleware';
import { requireAuthenticatedUser } from '../middlewares/authorization.middleware';
import type { AccessTokenVerifier } from '../lib/security/token-verifier';
import type { RedisClient } from '@fitzen/backend-shared';
import { aiServiceClient } from '../services/ai.service-client';
import { authServiceClient } from '../services/auth.service-client';
import { mediaServiceClient } from '../services/media.service-client';
import { nutritionServiceClient } from '../services/nutrition.service-client';
import { profileServiceClient } from '../services/profile.service-client';
import { socialServiceClient } from '../services/social.service-client';
import type { RouteEntry, Upstream, UpstreamTarget } from '../types/service.types';
import { AI_ROUTES } from './ai.routes';
import { AUTH_ROUTES } from './auth.routes';
import { MEDIA_ROUTES } from './media.routes';
import { NUTRITION_ROUTES } from './nutrition.routes';
import { PROFILE_ROUTES } from './profile.routes';
import { SOCIAL_ROUTES } from './social.routes';
import { WORKOUT_ROUTES } from './workout.routes';

export const ROUTE_TABLE: RouteEntry[] = [
  ...AUTH_ROUTES,
  ...PROFILE_ROUTES,
  ...MEDIA_ROUTES,
  ...AI_ROUTES,
  ...WORKOUT_ROUTES,
  ...NUTRITION_ROUTES,
  ...SOCIAL_ROUTES,
];

export const LARGE_BODY_PATHS = [
  ...new Set(ROUTE_TABLE.filter((route) => route.bodyLimit && route.auth).map((route) => route.path)),
];

export function registerGatewayRoutes(
  app: Express,
  options: {
    config: GatewayConfig;
    logger: Logger;
    redis: RedisClient;
    verifier: AccessTokenVerifier;
    sensitiveLimiter: RequestHandler;
    userLimiter: RequestHandler;
  },
) {
  const { config, logger, redis, verifier } = options;
  const authenticate = requireAccessToken(verifier, redis, logger);
  const targets: Record<Upstream, UpstreamTarget> = {
    auth: authServiceClient(config),
    profile: profileServiceClient(config),
    ai: aiServiceClient(config),
    social: socialServiceClient(config),
    nutrition: nutritionServiceClient(config),
    media: mediaServiceClient(config),
  };
  const devRoutesEnabled = config.ENABLE_DEV_ROUTES && config.NODE_ENV !== 'production';

  for (const route of ROUTE_TABLE) {
    if (route.devOnly && !devRoutesEnabled) continue;
    const chain: RequestHandler[] = [];
    if (route.sensitive) chain.push(options.sensitiveLimiter);
    if (route.auth) chain.push(authenticate, requireAuthenticatedUser, options.userLimiter);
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
}
