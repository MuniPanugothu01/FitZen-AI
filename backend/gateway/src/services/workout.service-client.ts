import type { GatewayConfig } from '../config';
import type { UpstreamTarget } from '../types/service.types';
import { aiServiceClient } from './ai.service-client';

/** Workout plans are generated and served by the AI orchestrator. */
export function workoutServiceClient(config: GatewayConfig): UpstreamTarget {
  return aiServiceClient(config);
}
