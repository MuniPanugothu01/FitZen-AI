import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
import { captureLogger, resetRateLimits, TEST_UPSTASH_ENV, testKeys, testSecret } from '../../test-support/helpers';

type Seen = { method: string; path: string; headers: Record<string, string | string[] | undefined>; body: unknown };

const keys = testKeys();
const otherKeys = testKeys();
const secret = testSecret();
const { logger } = captureLogger('gateway-test');
const redis = createRedis(TEST_UPSTASH_ENV, { logger, name: 'gateway-test' });

/** PNG signature plus bytes that are invalid UTF-8, so a text round-trip would corrupt them. */
const IMAGE_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0xfe, 0x00, 0xc3]);

let seen: Seen[] = [];
let mode: 'ok' | 'slow' | 'internal-auth-error' | 'html-500' | 'flaky-get' = 'ok';
let flakyGets = 0;
const servers: Server[] = [];

function stubUpstream(name: string) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(async (req, res) => {
    seen.push({ method: req.method, path: req.originalUrl, headers: req.headers, body: req.body });
    if (req.path === '/health/ready') return res.json({ status: 'ready' });
    if (mode === 'slow') await new Promise((resolve) => setTimeout(resolve, 1_500));
    if (mode === 'flaky-get' && req.method === 'GET') {
      flakyGets += 1;
      if (flakyGets === 1) {
        req.socket.destroy();
        return;
      }
    }
    if (mode === 'internal-auth-error') {
      res.setHeader(INTERNAL_AUTH_ERROR_HEADER, '1');
      return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Invalid internal credentials.' } });
    }
    if (mode === 'html-500') return res.status(500).type('html').send('<h1>stack trace here</h1>');
    res.setHeader('x-upstream-secret', 'should-not-leak');
    if (req.path.startsWith('/v1/ai/plan/images/')) {
      res.setHeader('cache-control', 'private, max-age=31536000, immutable');
      return res.status(200).type('image/png').send(IMAGE_BYTES);
    }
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
  const aiUrl = await stubUpstream('ai');
  const socialUrl = await stubUpstream('social');
  const nutritionUrl = await stubUpstream('nutrition');
  const mediaUrl = await stubUpstream('media');
  const config = loadConfig({
    AI_ORCHESTRATOR_URL: aiUrl,
    SOCIAL_SERVICE_URL: socialUrl,
    NUTRITION_SERVICE_URL: nutritionUrl,
    MEDIA_SERVICE_URL: mediaUrl,
    NODE_ENV: 'test',
    ...TEST_UPSTASH_ENV,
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
  flakyGets = 0;
  await resetRateLimits(redis);
});

describe('routing', () => {
  it('forwards public auth routes to the auth service', async () => {
    const res = await request(app).post(ROUTES.auth.requestPhoneOtp).send({ phone: '+919876543210' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ upstream: 'auth' });
    expect(seen[0]).toMatchObject({ method: 'POST', path: ROUTES.auth.requestPhoneOtp, body: { phone: '+919876543210' } });
  });

  it('forwards profile routes to the profile service', async () => {
    const token = await accessToken();
    const res = await request(app).get(ROUTES.profile.me).set('authorization', `Bearer ${token}`);
    expect(res.body).toEqual({ upstream: 'profile' });
  });

  it('forwards social routes to the social service, only with a valid token', async () => {
    const token = await accessToken();
    const res = await request(app).get(ROUTES.social.posts).set('authorization', `Bearer ${token}`);
    expect(res.body).toEqual({ upstream: 'social' });
    const like = await request(app).put('/v1/social/posts/aaaaaaaaaaaaaaaaaaaaaaaa/like').set('authorization', `Bearer ${token}`);
    expect(like.body).toEqual({ upstream: 'social' });
    const anonymous = await request(app).get(ROUTES.social.posts);
    expect(anonymous.status).toBe(401);
    const post = { text: 'Leg day', photo: { mimeType: 'image/jpeg', data: 'A'.repeat(400_000) } };
    const created = await request(app)
      .post(ROUTES.social.posts)
      .set('authorization', `Bearer ${token}`)
      .set('idempotency-key', 'abcdefghijklmnop1234')
      .send(post);
    expect(created.status).toBe(200);
    expect(seen.at(-1)?.headers['idempotency-key']).toBe('abcdefghijklmnop1234');
  });

  it('forwards media library routes to the media service', async () => {
    const token = await accessToken();
    const anonymous = await request(app).post(ROUTES.media.uploadIntents).send({ category: 'meal_image' });
    expect(anonymous.status).toBe(401);
    const res = await request(app)
      .post(ROUTES.media.uploadIntents)
      .set('authorization', `Bearer ${token}`)
      .send({ category: 'meal_image', mimeType: 'image/jpeg', fileSize: 20 });
    expect(res.body).toEqual({ upstream: 'media' });
  });

  it('forwards nutrition routes to the nutrition service and food AI routes to the orchestrator', async () => {
    const auth = { authorization: `Bearer ${await accessToken()}` };
    expect((await request(app).get(`${ROUTES.nutrition.day}?date=2026-12-11`).set(auth)).body).toEqual({ upstream: 'nutrition' });
    expect((await request(app).delete('/v1/nutrition/entries/aaaaaaaaaaaaaaaaaaaaaaaa').set(auth)).body).toEqual({ upstream: 'nutrition' });
    expect((await request(app).get(`${ROUTES.nutrition.foodSearch}?q=oats`).set(auth)).body).toEqual({ upstream: 'nutrition' });
    expect((await request(app).post(ROUTES.ai.foodEstimate).set(auth).send({ text: '2 idli' })).body).toEqual({ upstream: 'ai' });
    expect((await request(app).get(ROUTES.nutrition.day)).status).toBe(401);
    expect((await request(app).post(ROUTES.ai.foodSuggest).send({ slot: 'lunch' })).status).toBe(401);
    expect((await request(app).post(ROUTES.ai.helpChat).send({ message: 'hello' })).status).toBe(401);
  });

  it('relays meal images byte-for-byte with their cache headers, only with a valid token', async () => {
    const path = '/v1/ai/plan/images/aaaaaaaaaaaaaaaaaaaaaaaa';
    expect((await request(app).get(path)).status).toBe(401);
    const res = await request(app).get(path).set('authorization', `Bearer ${await accessToken()}`).buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('private, max-age=31536000, immutable');
    expect(Buffer.compare(res.body as Buffer, IMAGE_BYTES)).toBe(0);
    expect(res.headers['x-upstream-secret']).toBeUndefined();
    expect(seen.at(-1)?.headers.authorization).toBeUndefined();
  });

  it('returns 404 for unknown routes and methods without contacting services', async () => {
    expect((await request(app).get('/v1/internal/users')).status).toBe(404);
    expect((await request(app).get(ROUTES.auth.requestPhoneOtp)).status).toBe(404);
    expect((await request(app).delete(ROUTES.profile.me).set('authorization', `Bearer ${await accessToken()}`)).status).toBe(404);
    expect(seen).toHaveLength(0);
  });

  it('keeps development routes disabled unless enabled', async () => {
    expect((await request(app).get(ROUTES.dev.mailbox).query({ email: 'a@example.com' })).status).toBe(404);
  });

  it('does not pass internal upstream headers back to clients', async () => {
    const res = await request(app).post(ROUTES.auth.requestPhoneOtp).send({});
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
      .post(ROUTES.auth.requestPhoneOtp)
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
    const res = await request(app).post(ROUTES.auth.requestPhoneOtp).send({});
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
  });
});

describe('request ids, limits and failures', () => {
  it('generates request ids and ignores client-supplied ones', async () => {
    const res = await request(app).post(ROUTES.auth.requestPhoneOtp).set('x-request-id', 'attacker-chosen-id').send({});
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(seen[0].headers['x-request-id']).toBe(res.headers['x-request-id']);
  });

  it('starts its own trace instead of trusting a client traceparent, and forwards it upstream', async () => {
    const spoofed = `00-${'a'.repeat(32)}-${'b'.repeat(16)}-01`;
    const res = await request(app).post(ROUTES.auth.requestPhoneOtp).set('traceparent', spoofed).send({});
    expect(res.status).toBe(200);
    const forwarded = String(seen[0].headers.traceparent);
    expect(forwarded).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
    expect(forwarded).not.toContain('a'.repeat(32));
  });

  it('rate-limits credential endpoints per IP', async () => {
    for (let i = 0; i < 5; i++) await request(app).post(ROUTES.auth.requestPhoneOtp).send({}).expect(200);
    const res = await request(app).post(ROUTES.auth.requestPhoneOtp).send({});
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('rejects oversized bodies', async () => {
    const res = await request(app).post(ROUTES.auth.requestPhoneOtp).send({ phone: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(seen).toHaveLength(0);
  });

  it('accepts a larger body only on the photo upload route, and only after authentication', async () => {
    const photo = { mimeType: 'image/jpeg', data: 'A'.repeat(200_000) };
    const anonymous = await request(app).put(ROUTES.profile.avatar).send(photo);
    expect(anonymous.status).toBe(401);
    expect(seen).toHaveLength(0);

    const token = await accessToken();
    const res = await request(app).put(ROUTES.profile.avatar).set('authorization', `Bearer ${token}`).send(photo);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(seen.at(-1)?.body).toEqual(photo);

    const tooBig = await request(app)
      .put(ROUTES.profile.avatar)
      .set('authorization', `Bearer ${token}`)
      .send({ ...photo, data: 'A'.repeat(500_000) });
    expect(tooBig.status).toBe(413);

    const elsewhere = await request(app).patch(ROUTES.profile.me).set('authorization', `Bearer ${token}`).send(photo);
    expect(elsewhere.status).toBe(413);
  });

  it('rejects malformed JSON', async () => {
    const res = await request(app).post(ROUTES.auth.requestPhoneOtp).set('content-type', 'application/json').send('{"email":');
    expect(res.status).toBe(400);
  });

  it('times out slow upstreams with 504', async () => {
    mode = 'slow';
    const res = await request(app).post(ROUTES.auth.requestPhoneOtp).send({});
    expect(res.status).toBe(504);
    expect(res.body.error.code).toBe('UPSTREAM_TIMEOUT');
  });

  it('hides non-JSON upstream errors', async () => {
    mode = 'html-500';
    const res = await request(app).post(ROUTES.auth.requestPhoneOtp).send({});
    expect(res.status).toBe(502);
    expect(JSON.stringify(res.body)).not.toContain('stack trace');
  });

  it('returns 502 when a service is down', async () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      ...TEST_UPSTASH_ENV,
      JWT_PUBLIC_KEY: keys.publicPem,
      INTERNAL_AUTH_SECRET: secret,
      AUTH_SERVICE_URL: 'http://127.0.0.1:1',
    } as NodeJS.ProcessEnv);
    const verifier = await createVerifier(config.JWT_PUBLIC_KEY, config.JWT_ISSUER, config.JWT_AUDIENCE);
    const downApp = createGatewayApp({ config, logger, redis, verifier, isShuttingDown: () => false });
    const res = await request(downApp).post(ROUTES.auth.requestPhoneOtp).send({});
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
    const ready = await request(downApp).get('/health/ready');
    expect(ready.status).toBe(503);
    expect(ready.body.checks.auth).toBe('fail');
  });

  it('reports health', async () => {
    await request(app).get('/health/live').expect(200);
    const ready = await request(app).get('/health/ready').expect(200);
    expect(ready.body.checks).toEqual({ redis: 'ok', auth: 'ok', profile: 'ok', ai: 'ok', social: 'ok', nutrition: 'ok', media: 'ok' });
    await request(app).get('/health').expect(200);
    await request(app).get('/ready').expect(200);
  });

  it('retries a failed GET once and does not retry POST', async () => {
    mode = 'flaky-get';
    const token = await accessToken();
    const res = await request(app).get(ROUTES.auth.me).set('authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(flakyGets).toBe(2);

    seen = [];
    mode = 'slow';
    const post = await request(app).post(ROUTES.auth.requestPhoneOtp).send({});
    expect(post.status).toBe(504);
    expect(seen).toHaveLength(1);
  });

  it('fails closed when Redis cannot count requests', async () => {
    const broken = {
      ...redis,
      incr: async () => {
        throw new Error('redis down');
      },
    };
    const config = loadConfig({
      NODE_ENV: 'test',
      ...TEST_UPSTASH_ENV,
      JWT_PUBLIC_KEY: keys.publicPem,
      INTERNAL_AUTH_SECRET: secret,
    } as NodeJS.ProcessEnv);
    const verifier = await createVerifier(config.JWT_PUBLIC_KEY, config.JWT_ISSUER, config.JWT_AUDIENCE);
    const closedApp = createGatewayApp({ config, logger, redis: broken, verifier, isShuttingDown: () => false });
    const res = await request(closedApp).post(ROUTES.auth.requestPhoneOtp).send({});
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
  });
});
