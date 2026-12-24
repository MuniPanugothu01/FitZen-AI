import { createRedis, type Logger, type RedisClient } from '@fitzen/backend-shared';
import type { GatewayConfig } from '../../config';

export function createGatewayRedis(config: GatewayConfig, logger: Logger): RedisClient {
  return createRedis(config, { logger, name: 'gateway' });
}
