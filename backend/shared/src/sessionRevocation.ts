import type { RedisClient } from './redis';

/**
 * Session revocation list. Written only by auth-service on logout, reuse
 * detection and password reset; read by the gateway so a revoked session's
 * still-unexpired access tokens are rejected immediately. Entries expire with
 * the access-token lifetime.
 */
const key = (sessionId: string) => `auth:revoked-sid:${sessionId}`;

export async function markSessionsRevoked(redis: RedisClient, sessionIds: string[], ttlSec: number) {
  if (sessionIds.length === 0) return;
  const pipeline = redis.pipeline();
  for (const sid of sessionIds) pipeline.set(key(sid), '1', 'EX', ttlSec);
  await pipeline.exec();
}

export async function isSessionRevoked(redis: RedisClient, sessionId: string) {
  return (await redis.exists(key(sessionId))) === 1;
}
