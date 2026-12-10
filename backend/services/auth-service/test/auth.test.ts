import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { jwtVerify } from 'jose';
import { ROUTES } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER, isSessionRevoked } from '@fitzen/backend-shared';
import { createAuthHarness, type AuthHarness } from './harness';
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
const PASSWORD = 'correct-horse-battery';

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

/** Waits for the worker to deliver a code to the dev mailbox and extracts it. */
async function latestCode(email: string, kind: 'verification_code' | 'password_reset_code', after = new Date(0)) {
  const mail = await waitFor(() =>
    h.models.DevMail.findOne({ to: email, kind, createdAt: { $gt: after } }).sort({ createdAt: -1 }).lean(),
  );
  return /\b(\d{4})\b/.exec(mail.text)![1];
}

async function registerAndVerify(email = newEmail()) {
  await post(A.register, { displayName: 'Test User', email, password: PASSWORD }, 202);
  const code = await latestCode(email, 'verification_code');
  const res = await post(A.verifyEmail, { email, code }, 200);
  return { email, body: res.body };
}

const claimsOf = async (accessToken: string) =>
  (await jwtVerify(accessToken, h.tokens.keys.publicKey, { issuer: 'fitzen-auth', audience: 'fitzen-api', algorithms: ['EdDSA'] })).payload;

describe('internal authentication', () => {
  it('rejects requests without a gateway token', async () => {
    const res = await request(h.app).post(A.login).send({ email: 'a@example.com', password: 'x' });
    expect(res.status).toBe(401);
    expect(res.headers['x-internal-auth-error']).toBe('1');
  });

  it('rejects tokens signed with the wrong secret or for another service', async () => {
    const wrongSecret = await h.internal(undefined, undefined, 'auth-service', 'x'.repeat(40));
    const wrongAudience = await h.internal(undefined, undefined, 'profile-service');
    for (const token of [wrongSecret, wrongAudience, 'garbage']) {
      const res = await request(h.app).post(A.login).set(INTERNAL_AUTH_HEADER, token).send({});
      expect(res.status).toBe(401);
    }
  });

  it('serves health checks without internal auth', async () => {
    await request(h.app).get('/health/live').expect(200);
    const ready = await request(h.app).get('/health/ready').expect(200);
    expect(ready.body.checks).toEqual({ mongo: 'ok', redis: 'ok' });
  });
});

describe('registration and email verification', () => {
  it('registers, queues a verification job and stores only a hashed code', async () => {
    const email = newEmail();
    const res = await post(A.register, { displayName: 'Asha', email, password: PASSWORD });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ status: 'verification_required' });

    const user = await h.models.User.findOne({ email }).lean();
    expect(user?.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(user?.emailVerifiedAt).toBeNull();

    const code = await latestCode(email, 'verification_code');
    const otp = await h.models.Otp.findOne({ userId: user!._id }).lean();
    expect(otp?.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(otp)).not.toContain(`"${code}"`);
  });

  it('responds identically for an email that already has a verified account', async () => {
    const { email } = await registerAndVerify();
    await resetRateLimits(h.redis);
    const res = await post(A.register, { displayName: 'Someone', email, password: 'another-password' });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ status: 'verification_required' });
    const notice = await waitFor(() => h.models.DevMail.findOne({ to: email, kind: 'account_exists' }).lean());
    expect(notice.text).not.toMatch(/\d{4}/);
    // Existing password unchanged.
    await post(A.login, { email, password: PASSWORD }, 200);
  });

  it('normalizes email case and whitespace', async () => {
    const email = newEmail();
    await post(A.register, { displayName: 'Case', email: `  ${email.toUpperCase()} `, password: PASSWORD }, 202);
    expect(await h.models.User.countDocuments({ email })).toBe(1);
  });

  it.each([
    ['invalid email', { displayName: 'A B', email: 'not-an-email', password: PASSWORD }],
    ['short password', { displayName: 'A B', email: 'a@example.com', password: 'short' }],
    ['missing name', { email: 'a@example.com', password: PASSWORD }],
    ['mass assignment', { displayName: 'A B', email: 'a@example.com', password: PASSWORD, emailVerifiedAt: new Date() }],
    ['NoSQL operator', { displayName: 'A B', email: { $gt: '' }, password: PASSWORD }],
  ])('rejects %s', async (_label, body) => {
    const res = await post(A.register, body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('rejects a wrong code and locks the code after the attempt limit', async () => {
    const email = newEmail();
    await post(A.register, { displayName: 'Lock', email, password: PASSWORD }, 202);
    const code = await latestCode(email, 'verification_code');
    const wrong = code === '0000' ? '1111' : '0000';

    const first = await post(A.verifyEmail, { email, code: wrong });
    expect(first.status).toBe(400);
    expect(first.body.error.code).toBe('INVALID_CODE');
    for (let i = 1; i < h.config.OTP_MAX_ATTEMPTS; i++) await post(A.verifyEmail, { email, code: wrong });

    const locked = await post(A.verifyEmail, { email, code });
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe('TOO_MANY_ATTEMPTS');
  });

  it('rejects an expired code', async () => {
    const email = newEmail();
    await post(A.register, { displayName: 'Exp', email, password: PASSWORD }, 202);
    const code = await latestCode(email, 'verification_code');
    await h.models.Otp.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await post(A.verifyEmail, { email, code });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_CODE');
  });

  it('gives the same error for unknown emails', async () => {
    const res = await post(A.verifyEmail, { email: newEmail(), code: '1234' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_CODE');
  });

  it('verifies the email and issues a strictly-scoped EdDSA access token', async () => {
    const { body } = await registerAndVerify();
    expect(body.user.emailVerified).toBe(true);
    const claims = await claimsOf(body.tokens.accessToken);
    expect(claims.sub).toBe(body.user.id);
    expect(typeof claims.sid).toBe('string');
    expect(claims.exp! - claims.iat!).toBe(h.config.ACCESS_TOKEN_TTL_SEC);
    expect(body.tokens.refreshToken).toMatch(/^[a-f0-9]{24}\./);
  });

  it('does not reuse a consumed code', async () => {
    const email = newEmail();
    await post(A.register, { displayName: 'Once', email, password: PASSWORD }, 202);
    const code = await latestCode(email, 'verification_code');
    await post(A.verifyEmail, { email, code }, 200);
    await post(A.verifyEmail, { email, code }, 400);
  });
});

describe('login', () => {
  it('logs in a verified user', async () => {
    const { email } = await registerAndVerify();
    const res = await post(A.login, { email, password: PASSWORD }, 200);
    expect(res.body.tokens.accessToken).toBeTruthy();
  });

  it('returns the same error for a wrong password and an unknown email', async () => {
    const { email } = await registerAndVerify();
    const wrong = await post(A.login, { email, password: 'wrong-password-123' });
    const unknown = await post(A.login, { email: newEmail(), password: 'wrong-password-123' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.error.message).toBe(wrong.body.error.message);
  });

  it('asks unverified users to verify and resends the code', async () => {
    const email = newEmail();
    await post(A.register, { displayName: 'Unv', email, password: PASSWORD }, 202);
    await latestCode(email, 'verification_code');
    // Simulate the 60s cooldown and minute-bucket job id having passed.
    await resetRateLimits(h.redis);
    await h.producer.queue.clean(0, 1000, 'completed');
    const res = await post(A.login, { email, password: PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    await waitFor(async () => (await h.models.DevMail.countDocuments({ to: email })) >= 2);
  });

  it('rate-limits repeated failures for one account', async () => {
    const { email } = await registerAndVerify();
    for (let i = 0; i < 10; i++) await post(A.login, { email, password: 'wrong-password-123' }, 401);
    const blocked = await post(A.login, { email, password: PASSWORD });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });

  it('rejects NoSQL operators in credentials', async () => {
    const res = await post(A.login, { email: 'a@example.com', password: { $ne: null } });
    expect(res.status).toBe(400);
  });
});

describe('refresh rotation and sessions', () => {
  it('rotates refresh tokens and revokes the session when an old token is reused', async () => {
    const { body } = await registerAndVerify();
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
    const { body } = await registerAndVerify();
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
    const { email, body } = await registerAndVerify();
    const second = (await post(A.login, { email, password: PASSWORD }, 200)).body;
    const sid = (await claimsOf(body.tokens.accessToken)).sid as string;

    await await authed('post', A.logout, body.user.id, sid, 204);
    expect((await post(A.refresh, { refreshToken: body.tokens.refreshToken })).status).toBe(401);
    expect((await authed('get', A.me, body.user.id, sid)).status).toBe(401);
    await post(A.refresh, { refreshToken: second.tokens.refreshToken }, 200);
  });

  it('logout-all revokes every session', async () => {
    const { email, body } = await registerAndVerify();
    const second = (await post(A.login, { email, password: PASSWORD }, 200)).body;
    const sid = (await claimsOf(body.tokens.accessToken)).sid as string;
    await await authed('post', A.logoutAll, body.user.id, sid, 204);
    expect((await post(A.refresh, { refreshToken: second.tokens.refreshToken })).status).toBe(401);
    const secondSid = (await claimsOf(second.tokens.accessToken)).sid as string;
    expect(await isSessionRevoked(h.redis, secondSid)).toBe(true);
  });

  it('returns the current user from /me', async () => {
    const { body } = await registerAndVerify();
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
    const alice = (await registerAndVerify()).body;
    const bob = (await registerAndVerify()).body;
    const aliceSid = (await claimsOf(alice.tokens.accessToken)).sid as string;
    const bobSid = (await claimsOf(bob.tokens.accessToken)).sid as string;

    const res = await authed('delete', `${A.sessions}/${aliceSid}`, bob.user.id, bobSid);
    expect(res.status).toBe(404);
    await post(A.refresh, { refreshToken: alice.tokens.refreshToken }, 200);

    const list = await await authed('get', A.sessions, bob.user.id, bobSid, 200);
    expect(list.body.sessions.map((s: { id: string }) => s.id)).toEqual([bobSid]);
  });
});

describe('password reset', () => {
  it('accepts unknown emails without revealing them', async () => {
    const res = await post(A.forgotPassword, { email: newEmail() });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ status: 'accepted' });
  });

  it('resets the password with a single-use token and revokes sessions', async () => {
    const { email, body } = await registerAndVerify();
    const before = new Date();
    await post(A.forgotPassword, { email }, 202);
    const code = await latestCode(email, 'password_reset_code', before);

    const verified = await post(A.verifyResetCode, { email, code }, 200);
    const { resetToken } = verified.body;
    await post(A.resetPassword, { resetToken, password: 'a-brand-new-password' }, 204);

    expect((await post(A.resetPassword, { resetToken, password: 'yet-another-password' })).status).toBe(400);
    expect((await post(A.login, { email, password: PASSWORD })).status).toBe(401);
    await post(A.login, { email, password: 'a-brand-new-password' }, 200);
    expect((await post(A.refresh, { refreshToken: body.tokens.refreshToken })).status).toBe(401);
  });
});

describe('development mailbox', () => {
  it('states that nothing was delivered', async () => {
    const email = newEmail();
    await post(A.register, { displayName: 'Dev', email, password: PASSWORD }, 202);
    await latestCode(email, 'verification_code');
    const res = await request(h.app)
      .get(ROUTES.dev.mailbox)
      .query({ email })
      .set(INTERNAL_AUTH_HEADER, await h.internal())
      .expect(200);
    expect(res.body.delivered).toBe(false);
    expect(res.body.messages[0].kind).toBe('verification_code');
  });
});

describe('logging', () => {
  it('never writes passwords, codes or tokens to logs', async () => {
    const { email, body } = await registerAndVerify();
    const code = await latestCode(email, 'verification_code');
    const logs = h.logs.text();
    expect(logs.length).toBeGreaterThan(0);
    expect(logs).not.toContain(PASSWORD);
    expect(logs).not.toContain(body.tokens.accessToken);
    expect(logs).not.toContain(body.tokens.refreshToken);
    expect(logs).not.toContain(email);
    expect(logs).not.toMatch(new RegExp(`code[^\\n]{0,20}${code}`));
  });
});
