import type { Request, RequestHandler, Response } from 'express';
import type { Redis } from 'ioredis';
import { AppError } from './errors';
import type { Logger } from './logger';

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterSec: number };

const SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('TTL', KEYS[1])
return {current, ttl}
`;

/** Fixed-window counter stored in Redis so limits hold across instances. */
export async function consumeRateLimit(
  redis: Redis,
  key: string,
  limit: number,
  windowSec: number,
): Promise<RateLimitResult> {
  const [count, ttl] = (await redis.eval(SCRIPT, 1, `rl:${key}`, String(windowSec))) as [
    number,
    number,
  ];
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSec: ttl > 0 ? ttl : windowSec,
  };
}

export type RateLimiterOptions = {
  redis: Redis;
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
