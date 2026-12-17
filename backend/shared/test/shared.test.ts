import { describe, expect, it } from 'vitest';
import { Writable } from 'node:stream';
import { z } from 'zod';
import {
  CorsOriginsSchema,
  createLogger,
  parseEnv,
  SecretSchema,
  signInternalToken,
  verifyInternalToken,
} from '../src';

describe('parseEnv', () => {
  it('lists variable names but never values', () => {
    const schema = z.object({ SECRET: SecretSchema });
    try {
      parseEnv(schema, { SECRET: 'too-short-secret-value' });
      expect.unreachable();
    } catch (err) {
      expect((err as Error).message).toContain('SECRET');
      expect((err as Error).message).not.toContain('too-short-secret-value');
    }
  });

  it('refuses wildcard CORS', () => {
    expect(CorsOriginsSchema.safeParse('*').success).toBe(false);
    expect(CorsOriginsSchema.parse('http://a.test, http://b.test')).toEqual(['http://a.test', 'http://b.test']);
  });
});

describe('logger redaction', () => {
  it('redacts credentials, tokens and health data', () => {
    let output = '';
    const stream = new Writable({
      write(chunk, _enc, cb) {
        output += chunk.toString();
        cb();
      },
    });
    const logger = createLogger('test', 'info', stream);
    logger.info({
      password: 'hunter2-password',
      code: '4821',
      refreshToken: 'refresh-secret',
      email: 'person@example.com',
      body: { healthConditions: ['diabetes'], injuries: ['knee'] },
      headers: { authorization: 'Bearer abc.def.ghi' },
    });
    for (const secret of ['hunter2-password', '4821', 'refresh-secret', 'person@example.com', 'diabetes', 'knee', 'abc.def.ghi']) {
      expect(output).not.toContain(secret);
    }
    expect(output).toContain('[REDACTED]');
  });
});

describe('internal tokens', () => {
  const secret = 'a'.repeat(48);

  it('round-trips identity for the intended audience only', async () => {
    const token = await signInternalToken(secret, 'profile-service', { userId: 'u1', sessionId: 's1', requestId: 'r1' });
    await expect(verifyInternalToken(secret, 'profile-service', token)).resolves.toEqual({ userId: 'u1', sessionId: 's1' });
    await expect(verifyInternalToken(secret, 'auth-service', token)).rejects.toThrow();
    await expect(verifyInternalToken('b'.repeat(48), 'profile-service', token)).rejects.toThrow();
  });
});
