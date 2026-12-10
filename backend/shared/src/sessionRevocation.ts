import type { Redis } from 'ioredis';

/**
 * Session revocation list. Written only by auth-service on logout, reuse
 * detection and password reset; read by the gateway so a revoked session's
 * still-unexpired access tokens are rejected immediately. Entries expire with
 * the access-token lifetime.
 */
const key = (sessionId: string) => `auth:revoked-sid:${sessionId}`;

export async function markSessionsRevoked(redis: Redis, sessionIds: string[], ttlSec: number) {
  if (sessionIds.length === 0) return;
  const pipeline = redis.pipeline();
  for (const sid of sessionIds) pipeline.set(key(sid), '1', 'EX', ttlSec);
  await pipeline.exec();
}

export async function isSessionRevoked(redis: Redis, sessionId: string) {
  return (await redis.exists(key(sessionId))) === 1;
}
