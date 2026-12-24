import { describe, expect, it } from 'vitest';
import { ConfigError } from '@fitzen/backend-shared';
import { loadConfig } from '../src/config';
import { TEST_UPSTASH_ENV, testKeys, testSecret } from '../../test-support/helpers';

const keys = testKeys();

const base = {
  NODE_ENV: 'test',
  ...TEST_UPSTASH_ENV,
  JWT_PUBLIC_KEY: keys.publicPem,
  INTERNAL_AUTH_SECRET: testSecret(),
} as NodeJS.ProcessEnv;

describe('gateway config', () => {
  it('loads existing service URLs and Upstash credentials', () => {
    const config = loadConfig(base);
    expect(config.GATEWAY_PORT).toBe(8080);
    expect(config.AUTH_SERVICE_URL).toBe('http://127.0.0.1:4001');
    expect(config.AI_ORCHESTRATOR_URL).toBe('http://127.0.0.1:4003');
    expect(config.SOCIAL_SERVICE_URL).toBe('http://127.0.0.1:4004');
    expect(config.NUTRITION_SERVICE_URL).toBe('http://127.0.0.1:4005');
    expect(config.MEDIA_SERVICE_URL).toBe('http://127.0.0.1:4006');
  });

  it('refuses development routes in production', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production', ENABLE_DEV_ROUTES: 'true' })).toThrow(ConfigError);
  });

  it('lists missing secrets by name only', () => {
    try {
      loadConfig({ NODE_ENV: 'test', JWT_PUBLIC_KEY: keys.publicPem } as NodeJS.ProcessEnv);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ConfigError);
      expect((err as Error).message).toContain('INTERNAL_AUTH_SECRET');
      expect((err as Error).message).not.toContain(keys.publicPem);
    }
  });
});
