import type { Logger, RedisClient } from '@fitzen/backend-shared';
import type { GatewayConfig } from '../config';
import type { AccessTokenVerifier } from '../lib/security/token-verifier';

export type GatewayDeps = {
  config: GatewayConfig;
  logger: Logger;
  redis: RedisClient;
  verifier: AccessTokenVerifier;
  isShuttingDown: () => boolean;
};
