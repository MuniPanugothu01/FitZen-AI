import type { GatewayConfig } from '../config';
import type { UpstreamTarget } from '../types/service.types';

export function authServiceClient(config: GatewayConfig): UpstreamTarget {
  return { name: 'auth-service', baseUrl: config.AUTH_SERVICE_URL, audience: 'auth-service' };
}
