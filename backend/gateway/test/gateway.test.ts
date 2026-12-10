import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import request from 'supertest';
import express from 'express';
import type { Server } from 'node:http';
import { SignJWT, importPKCS8, type CryptoKey } from 'jose';
import { ROUTES } from '@fitzen/contracts';
import {
  INTERNAL_AUTH_ERROR_HEADER,
  INTERNAL_AUTH_HEADER,
  createRedis,
  markSessionsRevoked,
  verifyInternalToken,
} from '@fitzen/backend-shared';
import { createGatewayApp } from '../src/app';
import { createVerifier } from '../src/accessToken';
import { loadConfig } from '../src/config';
import { captureLogger, resetRateLimits, testKeys, testSecret } from '../../test-support/helpers';

type Seen = { method: string; path: string; headers: Record<string, string | string[] | undefined>; body: unknown };

const keys = testKeys();
const otherKeys = testKeys();
const secret = testSecret();
const { logger } = captureLogger('gateway-test');
const redis = createRedis(inject('redisUrl'), { role: 'command', logger, name: 'gateway-test' });

let seen: Seen[] = [];
let mode: 'ok' | 'slow' | 'internal-auth-error' | 'html-500' = 'ok';
const servers: Server[] = [];

function stubUpstream(name: string) {
  const app = express();
  app.use(express.json());
  app.use(async (req, res) => {
    seen.push({ method: req.method, path: req.originalUrl, headers: req.headers, body: req.body });
    if (req.path === '/health/ready') return res.json({ status: 'ready' });
    if (mode === 'slow') await new Promise((resolve) => setTimeout(resolve, 1_500));
    if (mode === 'internal-auth-error') {
      res.setHeader(INTERNAL_AUTH_ERROR_HEADER, '1');
      return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Invalid internal credentials.' } });
    }
    if (mode === 'html-500') return res.status(500).type('html').send('<h1>stack trace here</h1>');
    res.setHeader('x-upstream-secret', 'should-not-leak');
    return res.status(200).json({ upstream: name });
  });
  return new Promise<string>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      servers.push(server);
      const address = server.address();
      resolve(`http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`);
    });
  });
}

let app: express.Express;
let privateKey: CryptoKey;
let otherPrivateKey: CryptoKey;

async function accessToken(
  claims: { sub?: string; sid?: string } = {},
  options: { exp?: string | number; aud?: string; iss?: string; key?: CryptoKey } = {},
) {
  return new SignJWT({ sid: claims.sid ?? 'aaaaaaaaaaaaaaaaaaaaaaaa', ver: 1 })
    .setProtectedHeader({ alg: 'EdDSA' })
    .setSubject(claims.sub ?? 'bbbbbbbbbbbbbbbbbbbbbbbb')
    .setIssuer(options.iss ?? 'fitzen-auth')
    .setAudience(options.aud ?? 'fitzen-api')
    .setIssuedAt()
    .setExpirationTime(options.exp ?? '15m')
    .sign(options.key ?? privateKey);
}

beforeAll(async () => {
  const authUrl = await stubUpstream('auth');
  const profileUrl = await stubUpstream('profile');
  const config = loadConfig({
    NODE_ENV: 'test',
    REDIS_URL: inject('redisUrl'),
    JWT_PUBLIC_KEY: keys.publicPem,
    INTERNAL_AUTH_SECRET: secret,
    AUTH_SERVICE_URL: authUrl,
    PROFILE_SERVICE_URL: profileUrl,
    UPSTREAM_TIMEOUT_MS: '500',
    RATE_LIMIT_AUTH_IP_PER_MIN: '5',
  } as NodeJS.ProcessEnv);
  const verifier = await createVerifier(config.JWT_PUBLIC_KEY, config.JWT_ISSUER, config.JWT_AUDIENCE);
  app = createGatewayApp({ config, logger, redis, verifier, isShuttingDown: () => false });
  privateKey = await importPKCS8(keys.privatePem, 'EdDSA');
  otherPrivateKey = await importPKCS8(otherKeys.privatePem, 'EdDSA');
});

afterAll(async () => {
  await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))));
  await redis.quit();
});

beforeEach(async () => {
  seen = [];
  mode = 'ok';
  await resetRateLimits(redis);
});

describe('routing', () => {
  it('forwards public auth routes to the auth service', async () => {
    const res = await request(app).post(ROUTES.auth.login).send({ email: 'a@example.com', password: 'x' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ upstream: 'auth' });
    expect(seen[0]).toMatchObject({ method: 'POST', path: ROUTES.auth.login, body: { email: 'a@example.com', password: 'x' } });
  });

  it('forwards profile routes to the profile service', async () => {
    const token = await accessToken();
    const res = await request(app).get(ROUTES.profile.me).set('authorization', `Bearer ${token}`);
    expect(res.body).toEqual({ upstream: 'profile' });
  });

  it('returns 404 for unknown routes and methods without contacting services', async () => {
    expect((await request(app).get('/v1/internal/users')).status).toBe(404);
    expect((await request(app).get(ROUTES.auth.login)).status).toBe(404);
    expect((await request(app).delete(ROUTES.profile.me).set('authorization', `Bearer ${await accessToken()}`)).status).toBe(404);
    expect(seen).toHaveLength(0);
  });

  it('keeps development routes disabled unless enabled', async () => {
    expect((await request(app).get(ROUTES.dev.mailbox).query({ email: 'a@example.com' })).status).toBe(404);
  });

  it('does not pass internal upstream headers back to clients', async () => {
    const res = await request(app).post(ROUTES.auth.login).send({});
    expect(res.headers['x-upstream-secret']).toBeUndefined();
  });
});

describe('access token verification', () => {
  const protectedGet = (token?: string) => {
    const req = request(app).get(ROUTES.auth.me);
    return token ? req.set('authorization', `Bearer ${token}`) : req;
  };

  it('requires a bearer token', async () => {
    const res = await protectedGet();
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
    expect(seen).toHaveLength(0);
  });

  it('rejects expired tokens with TOKEN_EXPIRED', async () => {
    const res = await protectedGet(await accessToken({}, { exp: Math.floor(Date.now() / 1000) - 60 }));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it.each([
    ['wrong signing key', { key: undefined as CryptoKey | undefined, useOther: true }],
    ['wrong audience', { aud: 'other-api' }],
    ['wrong issuer', { iss: 'evil' }],
  ])('rejects tokens with %s', async (_label, opts) => {
    const token = await accessToken(
      {},
      { ...(opts as object), key: (opts as { useOther?: boolean }).useOther ? otherPrivateKey : undefined },
    );
    const res = await protectedGet(token);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects unsigned and HMAC-signed tokens (algorithm pinning)', async () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ sub: 'x', sid: 'y', ver: 1, iss: 'fitzen-auth', aud: 'fitzen-api', exp: 9999999999, iat: 1 }),
    ).toString('base64url');
    expect((await protectedGet(`${header}.${payload}.`)).status).toBe(401);

    const hmac = await new SignJWT({ sid: 'y', ver: 1 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('x')
      .setIssuer('fitzen-auth')
      .setAudience('fitzen-api')
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(new TextEncoder().encode(keys.publicPem));
    expect((await protectedGet(hmac)).status).toBe(401);
  });

  it('rejects tokens for revoked sessions', async () => {
    const sid = 'cccccccccccccccccccccccc';
    await markSessionsRevoked(redis, [sid], 60);
    const res = await protectedGet(await accessToken({ sid }));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_REVOKED');
  });
});

describe('internal service authentication', () => {
  it('sends a short-lived, audience-bound internal token with the verified identity', async () => {
    const token = await accessToken({ sub: 'dddddddddddddddddddddddd', sid: 'eeeeeeeeeeeeeeeeeeeeeeee' });
    await request(app).get(ROUTES.profile.me).set('authorization', `Bearer ${token}`).expect(200);
    const forwarded = seen[0].headers;
    const identity = await verifyInternalToken(secret, 'profile-service', String(forwarded[INTERNAL_AUTH_HEADER]));
    expect(identity).toEqual({ userId: 'dddddddddddddddddddddddd', sessionId: 'eeeeeeeeeeeeeeeeeeeeeeee' });
    await expect(verifyInternalToken(secret, 'auth-service', String(forwarded[INTERNAL_AUTH_HEADER]))).rejects.toThrow();
    expect(forwarded.authorization).toBeUndefined();
  });

  it('strips spoofed identity headers from clients', async () => {
    const spoofed = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject('victim').sign(new TextEncoder().encode('x'.repeat(40)));
    await request(app)
      .post(ROUTES.auth.login)
      .set(INTERNAL_AUTH_HEADER, spoofed)
      .set('x-user-id', 'victim')
      .set('x-forwarded-for', '1.2.3.4')
      .send({})
      .expect(200);
    const forwarded = seen[0].headers;
    expect(forwarded['x-user-id']).toBeUndefined();
    expect(forwarded['x-forwarded-for']).toBeUndefined();
    expect(forwarded[INTERNAL_AUTH_HEADER]).not.toBe(spoofed);
    const identity = await verifyInternalToken(secret, 'auth-service', String(forwarded[INTERNAL_AUTH_HEADER]));
    expect(identity.userId).toBeUndefined();
  });

  it('maps rejected internal credentials to 502 instead of signing the user out', async () => {
    mode = 'internal-auth-error';
    const res = await request(app).post(ROUTES.auth.login).send({});
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
  });
});

describe('request ids, limits and failures', () => {
  it('generates request ids and ignores client-supplied ones', async () => {
    const res = await request(app).post(ROUTES.auth.login).set('x-request-id', 'attacker-chosen-id').send({});
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(seen[0].headers['x-request-id']).toBe(res.headers['x-request-id']);
  });

  it('rate-limits credential endpoints per IP', async () => {
    for (let i = 0; i < 5; i++) await request(app).post(ROUTES.auth.login).send({}).expect(200);
    const res = await request(app).post(ROUTES.auth.login).send({});
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('rejects oversized bodies', async () => {
    const res = await request(app).post(ROUTES.auth.register).send({ displayName: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(seen).toHaveLength(0);
  });

  it('rejects malformed JSON', async () => {
    const res = await request(app).post(ROUTES.auth.login).set('content-type', 'application/json').send('{"email":');
    expect(res.status).toBe(400);
  });

  it('times out slow upstreams with 504', async () => {
    mode = 'slow';
    const res = await request(app).post(ROUTES.auth.login).send({});
    expect(res.status).toBe(504);
    expect(res.body.error.code).toBe('UPSTREAM_TIMEOUT');
  });

  it('hides non-JSON upstream errors', async () => {
    mode = 'html-500';
    const res = await request(app).post(ROUTES.auth.login).send({});
    expect(res.status).toBe(502);
    expect(JSON.stringify(res.body)).not.toContain('stack trace');
  });

  it('returns 502 when a service is down', async () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      REDIS_URL: inject('redisUrl'),
      JWT_PUBLIC_KEY: keys.publicPem,
      INTERNAL_AUTH_SECRET: secret,
      AUTH_SERVICE_URL: 'http://127.0.0.1:1',
    } as NodeJS.ProcessEnv);
    const verifier = await createVerifier(config.JWT_PUBLIC_KEY, config.JWT_ISSUER, config.JWT_AUDIENCE);
    const downApp = createGatewayApp({ config, logger, redis, verifier, isShuttingDown: () => false });
    const res = await request(downApp).post(ROUTES.auth.login).send({});
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
    const ready = await request(downApp).get('/health/ready');
    expect(ready.status).toBe(503);
    expect(ready.body.checks.auth).toBe('fail');
  });

  it('reports health', async () => {
    await request(app).get('/health/live').expect(200);
    const ready = await request(app).get('/health/ready').expect(200);
    expect(ready.body.checks).toEqual({ redis: 'ok', auth: 'ok', profile: 'ok' });
  });
});
