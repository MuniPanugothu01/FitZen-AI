import { Redis } from 'ioredis';
import { ConfigError } from './env';
import type { Logger } from './logger';

export type RedisRole = 'command' | 'worker';

/**
 * Validates a Redis TCP URL. Upstash must be used through its native TCP/TLS
 * endpoint (`rediss://default:<password>@<host>:6379`), never the REST URL.
 */
export function validateRedisUrl(raw: string, options: { requireTls?: boolean } = {}): URL {
  if (/^https?:\/\//i.test(raw)) {
    throw new ConfigError(
      'REDIS_URL is an HTTP(S) REST endpoint. BullMQ and ioredis need a TCP URL (redis:// or rediss://).',
    );
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ConfigError('REDIS_URL is not a valid URL.');
  }
  if (url.protocol !== 'redis:' && url.protocol !== 'rediss:') {
    throw new ConfigError('REDIS_URL must start with redis:// or rediss://.');
  }
  if (url.hostname.endsWith('.upstash.io') && url.protocol !== 'rediss:') {
    throw new ConfigError('Upstash Redis requires TLS: use rediss://.');
  }
  if (options.requireTls && url.protocol !== 'rediss:') {
    throw new ConfigError('REDIS_URL must use TLS (rediss://) in this environment.');
  }
  return url;
}

export function describeRedisUrl(url: URL) {
  return `${url.protocol}//${url.hostname}:${url.port || '6379'}`;
}

/**
 * Creates an ioredis client. Workers need `maxRetriesPerRequest: null` (BullMQ
 * requirement); command clients fail fast so HTTP requests do not hang.
 */
export function createRedis(
  rawUrl: string,
  options: { role: RedisRole; logger: Logger; name: string; requireTls?: boolean },
): Redis {
  const url = validateRedisUrl(rawUrl, { requireTls: options.requireTls });
  const tls = url.protocol === 'rediss:' ? { servername: url.hostname } : undefined;
  const client = new Redis(rawUrl, {
    connectionName: options.name,
    tls,
    maxRetriesPerRequest: options.role === 'worker' ? null : 2,
    // Command clients give up after 2s so HTTP requests never hang on Redis.
    commandTimeout: options.role === 'worker' ? undefined : 2_000,
    enableOfflineQueue: true,
    enableReadyCheck: true,
    connectTimeout: 10_000,
    retryStrategy: (times) => Math.min(times * 250, 5_000),
  });
  const target = { redis: describeRedisUrl(url), client: options.name };
  client.on('ready', () => options.logger.info(target, 'redis ready'));
  client.on('reconnecting', () => options.logger.warn(target, 'redis reconnecting'));
  client.on('end', () => options.logger.warn(target, 'redis connection closed'));
  client.on('error', (err: Error) =>
    options.logger.error({ ...target, errName: err.name, errMessage: err.message }, 'redis error'),
  );
  return client;
}

export async function pingRedis(client: Redis) {
  const reply = await client.ping();
  if (reply !== 'PONG') throw new Error('unexpected redis ping reply');
}
