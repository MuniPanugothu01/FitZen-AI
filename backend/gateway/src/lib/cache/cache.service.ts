import type { RedisClient } from '@fitzen/backend-shared';

/**
 * JSON cache for safe, non-sensitive values only. Misses and Redis errors
 * return null so callers never depend on the cache.
 */
export function createGatewayCache(redis: RedisClient) {
  return {
    async get<T>(key: string): Promise<T | null> {
      try {
        const raw = await redis.get(key);
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        return null;
      }
    },
    async set(key: string, value: unknown, ttlSec: number) {
      try {
        await redis.set(key, JSON.stringify(value), 'EX', ttlSec);
      } catch {
        // Cache writes are best-effort.
      }
    },
    async delete(key: string) {
      try {
        await redis.del(key);
      } catch {
        // Cache deletes are best-effort.
      }
    },
  };
}

export type GatewayCache = ReturnType<typeof createGatewayCache>;
