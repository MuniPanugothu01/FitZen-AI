import type { Express } from 'express';
import { healthRouter, type RedisClient } from '@fitzen/backend-shared';
import type { GatewayConfig } from '../config';
import { redisHealth } from '../lib/redis/redis.health';

async function upstreamReady(baseUrl: string) {
  const response = await fetch(new URL('/health/ready', baseUrl), { signal: AbortSignal.timeout(1_500) });
  if (!response.ok) throw new Error(`upstream not ready: ${response.status}`);
}

export function registerHealthRoutes(
  app: Express,
  config: GatewayConfig,
  redis: RedisClient,
  isShuttingDown: () => boolean,
) {
  app.use(
    healthRouter(
      'gateway',
      {
        redis: redisHealth(redis),
        auth: () => upstreamReady(config.AUTH_SERVICE_URL),
        profile: () => upstreamReady(config.PROFILE_SERVICE_URL),
        ai: () => upstreamReady(config.AI_ORCHESTRATOR_URL),
        social: () => upstreamReady(config.SOCIAL_SERVICE_URL),
        nutrition: () => upstreamReady(config.NUTRITION_SERVICE_URL),
        media: () => upstreamReady(config.MEDIA_SERVICE_URL),
      },
      isShuttingDown,
    ),
  );
}
