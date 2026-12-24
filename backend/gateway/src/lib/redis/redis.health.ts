import { pingRedis, type RedisClient } from '@fitzen/backend-shared';

export function redisHealth(redis: RedisClient) {
  return () => pingRedis(redis);
}
