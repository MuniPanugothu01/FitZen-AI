import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { NO_CACHE, UpstashCacheEnvSchema, createCacheFromEnv, createUpstashCache } from '../src/cache';
import { createLogger } from '../src/logger';

const logger = createLogger('cache-test', 'silent');
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('Upstash REST cache', () => {
  it('sends prefixed GET/SET commands with the bearer token and JSON values', async () => {
    const store = new Map<string, string>();
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const [op, key, value] = JSON.parse(String(init!.body)) as string[];
      if (op === 'SET') store.set(key!, value!);
      return json({ result: op === 'SET' ? 'OK' : store.get(key!) ?? null });
    });
    const cache = createUpstashCache({ url: 'https://cache.test', token: 'tok-123', prefix: 'fitzen:ai', logger, fetchImpl: fetchImpl as unknown as typeof fetch });

    await cache.set('k1', { url: 'https://x.test/a.jpg' }, 60);
    expect(await cache.get('k1')).toEqual({ url: 'https://x.test/a.jpg' });
    expect(await cache.get('missing')).toBeNull();

    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(String(url)).toBe('https://cache.test');
    expect((init!.headers as Record<string, string>).authorization).toBe('Bearer tok-123');
    expect(JSON.parse(String(init!.body))).toEqual(['SET', 'fitzen:ai:k1', '{"url":"https://x.test/a.jpg"}', 'EX', 60]);
  });

  it('treats errors, bad status and timeouts as a miss instead of failing', async () => {
    const broken = createUpstashCache({
      url: 'https://cache.test',
      token: 't',
      prefix: 'p',
      logger,
      fetchImpl: (async () => json({ error: 'WRONGPASS' }, 401)) as unknown as typeof fetch,
    });
    await expect(broken.get('k')).resolves.toBeNull();
    await expect(broken.set('k', 1, 10)).resolves.toBeUndefined();
    const offline = createUpstashCache({
      url: 'https://cache.test',
      token: 't',
      prefix: 'p',
      logger,
      fetchImpl: (async () => {
        throw new TypeError('fetch failed');
      }) as unknown as typeof fetch,
    });
    await expect(offline.get('k')).resolves.toBeNull();
  });

  it('is off unless both env values are set, and only accepts an https URL', () => {
    expect(createCacheFromEnv({}, 'p', logger)).toBe(NO_CACHE);
    expect(createCacheFromEnv({ UPSTASH_REDIS_REST_URL: 'https://x.upstash.io' }, 'p', logger)).toBe(NO_CACHE);
    expect(createCacheFromEnv({ UPSTASH_REDIS_REST_URL: 'https://x.upstash.io', UPSTASH_REDIS_REST_TOKEN: 't' }, 'p', logger).enabled).toBe(true);
    const schema = z.object(UpstashCacheEnvSchema);
    expect(schema.parse({ UPSTASH_REDIS_REST_URL: ' "https://x.upstash.io" ', UPSTASH_REDIS_REST_TOKEN: '' })).toEqual({
      UPSTASH_REDIS_REST_URL: 'https://x.upstash.io',
      UPSTASH_REDIS_REST_TOKEN: undefined,
    });
    expect(schema.safeParse({ UPSTASH_REDIS_REST_URL: 'http://x.upstash.io' }).success).toBe(false);
  });
});
