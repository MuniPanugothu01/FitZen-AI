import type { GatewayConfig } from '../config';
import type { UpstreamTarget } from '../types/service.types';

export function socialServiceClient(config: GatewayConfig): UpstreamTarget {
  return { name: 'social-service', baseUrl: config.SOCIAL_SERVICE_URL, audience: 'social-service' };
}
