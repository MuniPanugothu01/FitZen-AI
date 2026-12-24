import type { GatewayConfig } from '../config';
import type { UpstreamTarget } from '../types/service.types';

export function nutritionServiceClient(config: GatewayConfig): UpstreamTarget {
  return { name: 'nutrition-service', baseUrl: config.NUTRITION_SERVICE_URL, audience: 'nutrition-service' };
}
