import { z } from 'zod';
import type { Logger } from './logger';

/**
 * Best-effort cache for non-personal, re-computable data (for example
 * meal-photo search results). Never store tokens, profile or health data here.
 * Every failure behaves like a miss, so callers never depend on it.
 */
export interface Cache {
  readonly enabled: boolean;
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds: number): Promise<void>;
}

export const NO_CACHE: Cache = {
  enabled: false,
  get: async () => null,
  set: async () => {},
};

const optional = z
  .string()
  .optional()
  .transform((value) => value?.trim().replace(/^"|"$/g, '') || undefined);

const stripQuotes = (value: string | undefined) => value?.trim().replace(/^"|"$/g, '') || undefined;

/** Env fields for the Upstash REST cache. Both unset = cache off. */
export const UpstashCacheEnvSchema = {
  UPSTASH_REDIS_REST_URL: optional.pipe(z.url({ protocol: /^https$/ }).optional()),
  UPSTASH_REDIS_REST_TOKEN: optional,
};

/** Required Upstash REST credentials for rate limits, sessions and queues. */
export const UpstashRedisEnvSchema = {
  UPSTASH_REDIS_REST_URL: z
    .string()
    .min(1)
    .transform((value) => stripQuotes(value) ?? '')
    .pipe(z.url({ protocol: /^https$/ })),
  UPSTASH_REDIS_REST_TOKEN: z
    .string()
    .min(1)
    .transform((value) => stripQuotes(value) ?? ''),
};

export type UpstashCacheOptions = {
  url: string;
  token: string;
  /** Namespaces keys per service, e.g. "fitzen:ai". */
  prefix: string;
  logger: Logger;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

/** Upstash Redis over its REST API (`POST <url>` with a JSON command array). */
export function createUpstashCache(options: UpstashCacheOptions): Cache {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 1_500;
  let warned = false;

  const command = async (args: (string | number)[]): Promise<unknown> => {
    try {
      const response = await fetchImpl(options.url, {
        method: 'POST',
        headers: { authorization: `Bearer ${options.token}`, 'content-type': 'application/json' },
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
      const payload = (await response.json()) as { result?: unknown; error?: string };
      if (payload.error) throw new Error('command error');
      return payload.result ?? null;
    } catch (err) {
      // One warning per process is enough to notice a misconfiguration.
      if (!warned) {
        warned = true;
        options.logger.warn({ op: args[0], reason: (err as Error).message }, 'cache unavailable; continuing without it');
      }
      return null;
    }
  };

  const key = (k: string) => `${options.prefix}:${k}`;

  return {
    enabled: true,
    async get<T>(k: string) {
      const raw = await command(['GET', key(k)]);
      if (typeof raw !== 'string') return null;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    },
    async set(k, value, ttlSeconds) {
      await command(['SET', key(k), JSON.stringify(value), 'EX', Math.max(1, Math.round(ttlSeconds))]);
    },
  };
}

export function createCacheFromEnv(
  env: { UPSTASH_REDIS_REST_URL?: string; UPSTASH_REDIS_REST_TOKEN?: string },
  prefix: string,
  logger: Logger,
): Cache {
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) return NO_CACHE;
  return createUpstashCache({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN, prefix, logger });
}
