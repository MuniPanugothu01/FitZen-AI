import type { GatewayConfig } from '../config';
import type { UpstreamTarget } from '../types/service.types';

export function mediaServiceClient(config: GatewayConfig): UpstreamTarget {
  return { name: 'media-service', baseUrl: config.MEDIA_SERVICE_URL, audience: 'media-service' };
}
