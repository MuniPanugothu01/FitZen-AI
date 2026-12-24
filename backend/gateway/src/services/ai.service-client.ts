import type { GatewayConfig } from '../config';
import type { UpstreamTarget } from '../types/service.types';

export function aiServiceClient(config: GatewayConfig): UpstreamTarget {
  return { name: 'ai-orchestrator', baseUrl: config.AI_ORCHESTRATOR_URL, audience: 'ai-orchestrator' };
}
