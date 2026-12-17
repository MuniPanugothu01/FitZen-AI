import type { Request, RequestHandler, Response } from 'express';
import type { RedisClient } from './redis';
import { AppError } from './errors';
import type { Logger } from './logger';

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterSec: number };

/** Fixed-window counter stored in Redis so limits hold across instances. */
export async function consumeRateLimit(
  redis: RedisClient,
  key: string,
  limit: number,
  windowSec: number,
): Promise<RateLimitResult> {
  const redisKey = `rl:${key}`;
  const count = await redis.incr(redisKey);
  if (count === 1) await redis.expire(redisKey, windowSec);
  const ttl = await redis.ttl(redisKey);
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSec: ttl > 0 ? ttl : windowSec,
  };
}

export type RateLimiterOptions = {
  redis: RedisClient;
  logger: Logger;
  name: string;
  limit: number;
  windowSec: number;
  key: (req: Request, res: Response) => string | null;
  /** When Redis is unavailable: true rejects requests, false lets them through. */
  failClosed?: boolean;
};

export function rateLimiter(options: RateLimiterOptions): RequestHandler {
  return async (req, res, next) => {
    const subject = options.key(req, res);
    if (!subject) return next();
    try {
      const result = await consumeRateLimit(
        options.redis,
        `${options.name}:${subject}`,
        options.limit,
        options.windowSec,
      );
      res.setHeader('RateLimit-Limit', String(options.limit));
      res.setHeader('RateLimit-Remaining', String(result.remaining));
      if (!result.allowed) {
        res.setHeader('Retry-After', String(result.retryAfterSec));
        return next(new AppError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.'));
      }
      return next();
    } catch (err) {
      options.logger.error({ limiter: options.name, errName: (err as Error).name }, 'rate limiter unavailable');
      if (options.failClosed) {
        return next(new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Service temporarily unavailable.'));
      }
      return next();
    }
  };
}
