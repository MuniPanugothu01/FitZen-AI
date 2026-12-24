import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { jwtVerify } from 'jose';
import { ROUTES } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER, isSessionRevoked } from '@fitzen/backend-shared';
import { createAuthHarness, type AuthHarness } from './harness';
import { reconcileUserIndexes } from '../src/models';
import { resetRateLimits, waitFor } from '../../../test-support/helpers';

const A = ROUTES.auth;
let h: AuthHarness;

beforeAll(async () => {
  h = await createAuthHarness();
});
afterAll(async () => {
  await h?.close();
});
beforeEach(async () => {
  // Fresh rate-limit and cooldown counters per test.
  await resetRateLimits(h.redis);
});

let counter = 0;
const newEmail = () => `user${Date.now()}${counter++}@example.com`;
const newPhone = () => `+9198${String(Date.now()).slice(-6)}${String(counter++).padStart(2, '0')}`;

async function post(path: string, body: unknown, expectedStatus?: number) {
  const res = await request(h.app)
    .post(path)
    .set(INTERNAL_AUTH_HEADER, await h.internal())
    .send(body as object);
  if (expectedStatus) expect(res.status, JSON.stringify(res.body)).toBe(expectedStatus);
  return res;
}

async function authed(
  method: 'get' | 'post' | 'delete',
  path: string,
  userId: string,
  sessionId: string,
  expectedStatus?: number,
) {
  const res = await request(h.app)[method](path).set(INTERNAL_AUTH_HEADER, await h.internal(userId, sessionId));
  if (expectedStatus) expect(res.status, JSON.stringify(res.body)).toBe(expectedStatus);
  return res;
}

async function latestPhoneCode(phone: string, after = new Date(0)) {
  const mail = await waitFor(() =>
    h.models.DevMail.findOne({ to: phone, kind: 'phone_verification_code', createdAt: { $gt: after } })
      .sort({ createdAt: -1 })
      .lean(),
  );
  return /\b(\d{6})\b/.exec(mail.text)![1];
}

async function phoneSignIn(phone = newPhone()) {
  await post(A.requestPhoneOtp, { phone }, 202);
  const code = await latestPhoneCode(phone);
  const res = await post(A.verifyPhoneOtp, { phone, code }, 200);
  return { phone, code, body: res.body };
}

async function secondPhoneSession(phone: string) {
  await resetRateLimits(h.redis);
  // Phone codes are queued once per user per minute.
  await h.producer.queue.clean(0, 1000, 'completed');
  const after = new Date();
  await post(A.requestPhoneOtp, { phone }, 202);
  const code = await latestPhoneCode(phone, after);
  return (await post(A.verifyPhoneOtp, { phone, code }, 200)).body;
}

const claimsOf = async (accessToken: string) =>
  (await jwtVerify(accessToken, h.tokens.keys.publicKey, { issuer: 'fitzen-auth', audience: 'fitzen-api', algorithms: ['EdDSA'] })).payload;

describe('internal authentication', () => {
  it('rejects requests without a gateway token', async () => {
    const res = await request(h.app).post(A.requestPhoneOtp).send({ phone: '+919876543210' });
    expect(res.status).toBe(401);
    expect(res.headers['x-internal-auth-error']).toBe('1');
  });

  it('rejects tokens signed with the wrong secret or for another service', async () => {
    const wrongSecret = await h.internal(undefined, undefined, 'auth-service', 'x'.repeat(40));
    const wrongAudience = await h.internal(undefined, undefined, 'profile-service');
    for (const token of [wrongSecret, wrongAudience, 'garbage']) {
      const res = await request(h.app).post(A.requestPhoneOtp).set(INTERNAL_AUTH_HEADER, token).send({});
      expect(res.status).toBe(401);
    }
  });

  it('serves health checks without internal auth', async () => {
    await request(h.app).get('/health/live').expect(200);
    const ready = await request(h.app).get('/health/ready').expect(200);
    expect(ready.body.checks).toEqual({ mongo: 'ok', redis: 'ok' });
  });
});

describe('email login inputs', () => {
  it('does not accept email or password sign-in', async () => {
    await post(A.register, { displayName: 'Asha', email: newEmail(), password: 'correct-horse-battery' }, 404);
    await post(A.login, { email: newEmail(), password: 'correct-horse-battery' }, 404);
    await post(A.forgotPassword, { email: newEmail() }, 404);
  });
});

describe('phone session token', () => {
  it('issues a strictly-scoped EdDSA access token', async () => {
    const { body } = await phoneSignIn();
    const claims = await claimsOf(body.tokens.accessToken);
    expect(claims.sub).toBe(body.user.id);
    expect(typeof claims.sid).toBe('string');
    expect(claims.exp! - claims.iat!).toBe(h.config.ACCESS_TOKEN_TTL_SEC);
    expect(body.tokens.refreshToken).toMatch(/^[a-f0-9]{24}\./);
  });
});

describe('refresh rotation and sessions', () => {
  it('rotates refresh tokens and revokes the session when an old token is reused', async () => {
    const { body } = await phoneSignIn();
    const first = body.tokens.refreshToken;
    const rotated = await post(A.refresh, { refreshToken: first }, 200);
    expect(rotated.body.tokens.refreshToken).not.toBe(first);

    const reuse = await post(A.refresh, { refreshToken: first });
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    const afterTheft = await post(A.refresh, { refreshToken: rotated.body.tokens.refreshToken });
    expect(afterTheft.status).toBe(401);
    expect(afterTheft.body.error.code).toBe('SESSION_REVOKED');

    const sid = (await claimsOf(body.tokens.accessToken)).sid as string;
    expect(await isSessionRevoked(h.redis, sid)).toBe(true);
  });

  it('stores only hashes of refresh tokens', async () => {
    const { body } = await phoneSignIn();
    const raw = JSON.stringify(await h.models.Session.find().lean());
    expect(raw).not.toContain(body.tokens.refreshToken.split('.')[1]);
  });

  it('rejects malformed and unknown refresh tokens', async () => {
    for (const refreshToken of ['x'.repeat(30), `${'a'.repeat(24)}.${'b'.repeat(43)}`]) {
      const res = await post(A.refresh, { refreshToken });
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('REFRESH_TOKEN_INVALID');
    }
  });

  it('logout revokes the current session only', async () => {
    const { phone, body } = await phoneSignIn();
    const second = await secondPhoneSession(phone);
    const sid = (await claimsOf(body.tokens.accessToken)).sid as string;

    await await authed('post', A.logout, body.user.id, sid, 204);
    expect((await post(A.refresh, { refreshToken: body.tokens.refreshToken })).status).toBe(401);
    expect((await authed('get', A.me, body.user.id, sid)).status).toBe(401);
    await post(A.refresh, { refreshToken: second.tokens.refreshToken }, 200);
  });

  it('logout-all revokes every session', async () => {
    const { phone, body } = await phoneSignIn();
    const second = await secondPhoneSession(phone);
    const sid = (await claimsOf(body.tokens.accessToken)).sid as string;
    await await authed('post', A.logoutAll, body.user.id, sid, 204);
    expect((await post(A.refresh, { refreshToken: second.tokens.refreshToken })).status).toBe(401);
    const secondSid = (await claimsOf(second.tokens.accessToken)).sid as string;
    expect(await isSessionRevoked(h.redis, secondSid)).toBe(true);
  });

  it('returns the current user from /me', async () => {
    const { body } = await phoneSignIn();
    const sid = (await claimsOf(body.tokens.accessToken)).sid as string;
    const res = await await authed('get', A.me, body.user.id, sid, 200);
    expect(res.body.user).toEqual(body.user);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('requires a user for protected routes', async () => {
    const res = await request(h.app).get(A.me).set(INTERNAL_AUTH_HEADER, await h.internal());
    expect(res.status).toBe(401);
  });

  it("cannot revoke another user's session (IDOR)", async () => {
    const alice = (await phoneSignIn()).body;
    const bob = (await phoneSignIn()).body;
    const aliceSid = (await claimsOf(alice.tokens.accessToken)).sid as string;
    const bobSid = (await claimsOf(bob.tokens.accessToken)).sid as string;

    const res = await authed('delete', `${A.sessions}/${aliceSid}`, bob.user.id, bobSid);
    expect(res.status).toBe(404);
    await post(A.refresh, { refreshToken: alice.tokens.refreshToken }, 200);

    const list = await await authed('get', A.sessions, bob.user.id, bobSid, 200);
    expect(list.body.sessions.map((s: { id: string }) => s.id)).toEqual([bobSid]);
  });
});

describe('development mailbox', () => {
  it('states that nothing was delivered', async () => {
    const phone = newPhone();
    await post(A.requestPhoneOtp, { phone }, 202);
    await latestPhoneCode(phone);
    const res = await request(h.app)
      .get(ROUTES.dev.mailbox)
      .query({ phone })
      .set(INTERNAL_AUTH_HEADER, await h.internal())
      .expect(200);
    expect(res.body.delivered).toBe(false);
    expect(res.body.messages[0].kind).toBe('phone_verification_code');
  });
});

describe('phone verification', () => {
  it('creates a session from a development phone code', async () => {
    const phone = `+9198${String(Date.now()).slice(-8)}`;
    await post(A.requestPhoneOtp, { phone }, 202);
    const mail = await waitFor(() =>
      h.models.DevMail.findOne({ to: phone, kind: 'phone_verification_code' }).sort({ createdAt: -1 }).lean(),
    );
    const code = /\b(\d{6})\b/.exec(mail.text)![1];
    const verified = await post(A.verifyPhoneOtp, { phone, code }, 200);
    expect(verified.body.user.displayName).toBe('FitZen user');
    expect(verified.body.tokens.accessToken).toBeTruthy();
    const user = await h.models.User.findOne({ phone }).lean();
    expect(user?.phoneVerifiedAt).toBeTruthy();
    expect(JSON.stringify(await h.models.Otp.findOne({ userId: user!._id, purpose: 'verify_phone' }).lean())).not.toContain(
      `"${code}"`,
    );
  });

  it('rejects a phone number that is not E.164', async () => {
    await post(A.requestPhoneOtp, { phone: '9876543210' }, 400);
  });
});

describe('twilio phone verification', () => {
  it('signs in only after Twilio approves the code', async () => {
    const twilio = await createAuthHarness({
      TWILIO_ACCOUNT_SID: `AC${'a'.repeat(32)}`,
      TWILIO_AUTH_TOKEN: 'test-twilio-token',
      TWILIO_VERIFY_SERVICE_SID: `VA${'b'.repeat(32)}`,
    });
    const originalFetch = globalThis.fetch;
    const phone = `+9197${String(Date.now()).slice(-8)}`;
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/Verifications') && !url.includes('VerificationCheck')) {
        const friendlyName = new URLSearchParams(String(init?.body ?? '')).get('CustomFriendlyName');
        expect(friendlyName).toBe('Vybe');
        return new Response(JSON.stringify({ status: 'pending' }), { status: 201 });
      }
      if (url.includes('/VerificationCheck')) {
        const code = new URLSearchParams(String(init?.body ?? '')).get('Code');
        return new Response(JSON.stringify({ status: code === '246810' ? 'approved' : 'pending' }), { status: 200 });
      }
      return originalFetch(input, init);
    }) as typeof fetch;
    try {
      const requestOtp = await request(twilio.app)
        .post(A.requestPhoneOtp)
        .set(INTERNAL_AUTH_HEADER, await twilio.internal())
        .send({ phone });
      expect(requestOtp.status, JSON.stringify(requestOtp.body)).toBe(202);

      const rejected = await request(twilio.app)
        .post(A.verifyPhoneOtp)
        .set(INTERNAL_AUTH_HEADER, await twilio.internal())
        .send({ phone, code: '000000' });
      expect(rejected.status).toBe(400);

      const verified = await request(twilio.app)
        .post(A.verifyPhoneOtp)
        .set(INTERNAL_AUTH_HEADER, await twilio.internal())
        .send({ phone, code: '246810' });
      expect(verified.status, JSON.stringify(verified.body)).toBe(200);
      expect(verified.body.tokens.accessToken).toBeTruthy();
    } finally {
      globalThis.fetch = originalFetch;
      await twilio.close();
    }
  });

  it('uses a development code when Twilio rejects the send', async () => {
    const twilio = await createAuthHarness({
      TWILIO_ACCOUNT_SID: `AC${'a'.repeat(32)}`,
      TWILIO_AUTH_TOKEN: 'test-twilio-token',
      TWILIO_VERIFY_SERVICE_SID: `VA${'b'.repeat(32)}`,
    });
    const originalFetch = globalThis.fetch;
    const phone = `+9196${String(Date.now()).slice(-8)}`;
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes('verify.twilio.com')) {
        return new Response(JSON.stringify({ code: 20003, message: 'Authenticate' }), { status: 401 });
      }
      return originalFetch(input);
    }) as typeof fetch;
    try {
      const requestOtp = await request(twilio.app)
        .post(A.requestPhoneOtp)
        .set(INTERNAL_AUTH_HEADER, await twilio.internal())
        .send({ phone });
      expect(requestOtp.status, JSON.stringify(requestOtp.body)).toBe(202);
      const mail = await twilio.models.DevMail.findOne({ to: phone, kind: 'phone_verification_code' }).sort({ createdAt: -1 }).lean();
      const code = /\b(\d{6})\b/.exec(mail!.text)![1];
      const verified = await request(twilio.app)
        .post(A.verifyPhoneOtp)
        .set(INTERNAL_AUTH_HEADER, await twilio.internal())
        .send({ phone, code });
      expect(verified.status, JSON.stringify(verified.body)).toBe(200);
    } finally {
      globalThis.fetch = originalFetch;
      await twilio.close();
    }
  });
});

describe('google sign-in', () => {
  it('creates a verified session from a Google ID token', async () => {
    const email = newEmail();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          aud: 'test-web-client.apps.googleusercontent.com',
          iss: 'https://accounts.google.com',
          sub: `google-${email}`,
          email,
          email_verified: 'true',
          name: 'Google User',
          exp: String(Math.floor(Date.now() / 1000) + 3600),
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )) as typeof fetch;
    try {
      const res = await post(A.google, { idToken: 'google-id-token-value' }, 200);
      expect(res.body.user.email).toBe(email);
      expect(res.body.user.emailVerified).toBe(true);
      expect(res.body.tokens.accessToken).toBeTruthy();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('rejects a Google token issued for another client', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          aud: 'someone-else.apps.googleusercontent.com',
          iss: 'https://accounts.google.com',
          sub: 'google-sub',
          email: newEmail(),
          email_verified: 'true',
          exp: String(Math.floor(Date.now() / 1000) + 3600),
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )) as typeof fetch;
    try {
      await post(A.google, { idToken: 'google-id-token-value' }, 401);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('user indexes', () => {
  it('replaces a non-sparse unique email index so auth can start', async () => {
    await h.models.User.deleteMany({});
    await h.models.User.collection.dropIndex('email_1');
    await h.models.User.collection.createIndex({ email: 1 }, { unique: true, name: 'email_1' });
    await reconcileUserIndexes(h.models.User);
    await h.models.User.syncIndexes();
    const emailIndex = (await h.models.User.collection.indexes()).find((index) => index.name === 'email_1');
    expect(emailIndex?.sparse).toBe(true);
    expect(emailIndex?.unique).toBe(true);
  });
});

describe('logging', () => {
  it('never writes passwords, codes or tokens to logs', async () => {
    const { phone, code, body } = await phoneSignIn();
    const logs = h.logs.text();
    expect(logs.length).toBeGreaterThan(0);
    expect(logs).not.toContain(body.tokens.accessToken);
    expect(logs).not.toContain(body.tokens.refreshToken);
    expect(logs).not.toContain(phone);
    expect(logs).not.toMatch(new RegExp(`code[^\\n]{0,20}${code}`));
  });
});
