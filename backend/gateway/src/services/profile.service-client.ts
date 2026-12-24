import type { GatewayConfig } from '../config';
import type { UpstreamTarget } from '../types/service.types';

export function profileServiceClient(config: GatewayConfig): UpstreamTarget {
  return { name: 'profile-service', baseUrl: config.PROFILE_SERVICE_URL, audience: 'profile-service' };
}
