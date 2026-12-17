/// <reference path="./context.d.ts" />
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { Writable } from 'node:stream';
import { createLogger } from '@fitzen/backend-shared';

/** Unique lowercase suffix so each test file uses its own databases and queues. */
export const uniqueSuffix = () => `t${randomBytes(4).toString('hex')}`;

/** Dummy Upstash credentials; tests use the in-process Redis store. */
export const TEST_UPSTASH_ENV = {
  UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
  UPSTASH_REDIS_REST_TOKEN: 'test-upstash-token',
} as const;

export function testKeys() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  return {
    privatePem: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    publicPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  };
}

export const testSecret = () => randomBytes(32).toString('hex');
export const testEncryptionKey = () => randomBytes(32).toString('base64');

/** Logger that keeps every line in memory so tests can assert on what was logged. */
export function captureLogger(service: string) {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString());
      callback();
    },
  });
  return { logger: createLogger(service, 'info', stream), lines, text: () => lines.join('') };
}

/** Clears rate-limit / cooldown counters without touching queue data. */
export async function resetRateLimits(redis: { keys(pattern: string): Promise<string[]>; del(...keys: string[]): Promise<number> }) {
  const keys = await redis.keys('rl:*');
  if (keys.length) await redis.del(...keys);
}

export async function waitFor<T>(fn: () => Promise<T | null | undefined | false>, timeoutMs = 10_000, intervalMs = 50): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() > deadline) throw new Error('waitFor timed out');
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
