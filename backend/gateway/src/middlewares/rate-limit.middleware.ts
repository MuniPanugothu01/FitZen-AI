import { getContext, rateLimiter, type Logger, type RedisClient } from '@fitzen/backend-shared';
import type { GatewayConfig } from '../config';

export function createGatewayLimiters(config: GatewayConfig, redis: RedisClient, logger: Logger) {
  return {
    ip: rateLimiter({
      redis,
      logger,
      name: 'gw-ip',
      limit: config.RATE_LIMIT_IP_PER_MIN,
      windowSec: 60,
      key: (req) => req.ip ?? null,
      failClosed: true,
    }),
    sensitive: rateLimiter({
      redis,
      logger,
      name: 'gw-auth-ip',
      limit: config.RATE_LIMIT_AUTH_IP_PER_MIN,
      windowSec: 60,
      key: (req) => req.ip ?? null,
      failClosed: true,
    }),
    user: rateLimiter({
      redis,
      logger,
      name: 'gw-user',
      limit: config.RATE_LIMIT_USER_PER_MIN,
      windowSec: 60,
      key: (_req, res) => getContext(res).userId ?? null,
      failClosed: true,
    }),
  };
}
