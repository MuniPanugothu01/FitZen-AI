/**
 * End-to-end acceptance flow through the public gateway only:
 * register -> verification code (worker + dev mailbox) -> verify -> onboarding
 * status -> draft -> submit -> profile -> "close and reopen" (refresh with the
 * stored refresh token) -> profile still available -> logout.
 */
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import type { Server } from 'node:http';
import { randomBytes } from 'node:crypto';
import { ROUTES } from '@fitzen/contracts';
import { connectMongo, createRedis } from '@fitzen/backend-shared';
import { createGatewayApp } from '../gateway/src/app';
import { createVerifier } from '../gateway/src/accessToken';
import { loadConfig as loadGatewayConfig } from '../gateway/src/config';
import { createAuthHarness, type AuthHarness } from '../services/auth-service/test/harness';
import { createApp as createProfileApp } from '../services/profile-service/src/app';
import { loadConfig as loadProfileConfig } from '../services/profile-service/src/config';
import { registerModels as registerProfileModels } from '../services/profile-service/src/models';
import { validPayload } from '../../packages/contracts/test/fixtures';
import { captureLogger, testEncryptionKey, uniqueSuffix, waitFor } from '../test-support/helpers';

let auth: AuthHarness;
let gatewayUrl = '';
const servers: Server[] = [];
const cleanup: (() => Promise<unknown>)[] = [];

const listen = (app: { listen: (port: number, host: string, cb: () => void) => Server }) =>
  new Promise<string>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      servers.push(server);
      const address = server.address();
      resolve(`http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`);
    });
  });

beforeAll(async () => {
  auth = await createAuthHarness();
  const authUrl = await listen(auth.app);

  const profileLogs = captureLogger('profile-e2e');
  const profileConfig = loadProfileConfig({
    NODE_ENV: 'test',
    PROFILE_MONGO_URI: inject('mongoUri'),
    PROFILE_MONGO_DB: `fitzen_profiles_${uniqueSuffix()}`,
    INTERNAL_AUTH_SECRET: auth.config.INTERNAL_AUTH_SECRET,
    PROFILE_FIELD_ENCRYPTION_KEY: testEncryptionKey(),
  } as NodeJS.ProcessEnv);
  const profileConn = await connectMongo({
    uri: profileConfig.PROFILE_MONGO_URI,
    dbName: profileConfig.PROFILE_MONGO_DB,
    appName: 'profile-e2e',
    logger: profileLogs.logger,
  });
  const profileModels = registerProfileModels(profileConn);
  await Promise.all(Object.values(profileModels).map((m) => m.init()));
  const profileUrl = await listen(
    createProfileApp({ config: profileConfig, logger: profileLogs.logger, conn: profileConn, models: profileModels, isShuttingDown: () => false }),
  );
  cleanup.push(async () => {
    await profileConn.dropDatabase();
    await profileConn.close();
  });

  const gatewayLogs = captureLogger('gateway-e2e');
  const gatewayConfig = loadGatewayConfig({
    NODE_ENV: 'test',
    REDIS_URL: inject('redisUrl'),
    JWT_PUBLIC_KEY: auth.config.JWT_PUBLIC_KEY,
    INTERNAL_AUTH_SECRET: auth.config.INTERNAL_AUTH_SECRET,
    AUTH_SERVICE_URL: authUrl,
    PROFILE_SERVICE_URL: profileUrl,
    ENABLE_DEV_ROUTES: 'true',
  } as NodeJS.ProcessEnv);
  const gatewayRedis = createRedis(gatewayConfig.REDIS_URL, { role: 'command', logger: gatewayLogs.logger, name: 'gateway-e2e' });
  cleanup.push(() => gatewayRedis.quit());
  const verifier = await createVerifier(gatewayConfig.JWT_PUBLIC_KEY, gatewayConfig.JWT_ISSUER, gatewayConfig.JWT_AUDIENCE);
  gatewayUrl = await listen(
    createGatewayApp({ config: gatewayConfig, logger: gatewayLogs.logger, redis: gatewayRedis, verifier, isShuttingDown: () => false }),
  );
});

afterAll(async () => {
  await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))));
  for (const fn of cleanup) await fn();
  await auth?.close();
});

async function api(method: string, path: string, options: { body?: unknown; token?: string; headers?: Record<string, string> } = {}) {
  const response = await fetch(`${gatewayUrl}${path}`, {
    method,
    headers: {
      ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...options.headers,
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

describe('Phase 1 acceptance flow (through the gateway)', () => {
  const email = `e2e-${Date.now()}@example.com`;
  const password = 'e2e-strong-password';
  let accessToken = '';
  let refreshToken = '';

  it('registers and verifies the email using the queued verification code', async () => {
    const reg = await api('POST', ROUTES.auth.register, { body: { displayName: 'E2E User', email, password } });
    expect(reg.status).toBe(202);

    const mailbox = await waitFor(async () => {
      const res = await api('GET', `${ROUTES.dev.mailbox}?email=${encodeURIComponent(email)}`);
      return res.status === 200 && res.body.messages.length > 0 ? res.body : null;
    });
    expect(mailbox.delivered).toBe(false);
    const code = /\b(\d{4})\b/.exec(mailbox.messages[0].text)![1];

    const verified = await api('POST', ROUTES.auth.verifyEmail, { body: { email, code } });
    expect(verified.status).toBe(200);
    expect(verified.body.user.emailVerified).toBe(true);
    accessToken = verified.body.tokens.accessToken;
    refreshToken = verified.body.tokens.refreshToken;
  });

  it('reports onboarding as not completed and saves a draft', async () => {
    const status = await api('GET', ROUTES.onboarding.status, { token: accessToken });
    expect(status.status).toBe(200);
    expect(status.body.completed).toBe(false);

    const draft = await api('PUT', ROUTES.onboarding.draft, {
      token: accessToken,
      body: { schemaVersion: 1, lastStep: 'weight', fitnessGoal: 'lose_weight', weightKg: 70 },
    });
    expect(draft.status).toBe(200);
  });

  it('submits onboarding idempotently and stores the profile', async () => {
    const idempotencyKey = randomBytes(16).toString('hex');
    const payload = validPayload({ displayName: 'E2E User' });
    const first = await api('PUT', ROUTES.onboarding.submit, {
      token: accessToken,
      body: payload,
      headers: { 'idempotency-key': idempotencyKey },
    });
    expect(first.status).toBe(201);
    expect(first.body.targets.calories).toBeGreaterThan(0);

    const retry = await api('PUT', ROUTES.onboarding.submit, {
      token: accessToken,
      body: payload,
      headers: { 'idempotency-key': idempotencyKey },
    });
    expect(retry.status).toBe(201);
    expect(retry.body.profile.version).toBe(first.body.profile.version);
  });

  it('restores the session after the app is closed and reopened', async () => {
    // A relaunched app only has the refresh token from secure storage.
    const refreshed = await api('POST', ROUTES.auth.refresh, { body: { refreshToken } });
    expect(refreshed.status).toBe(200);
    accessToken = refreshed.body.tokens.accessToken;
    refreshToken = refreshed.body.tokens.refreshToken;

    const me = await api('GET', ROUTES.auth.me, { token: accessToken });
    expect(me.body.user.email).toBe(email);

    const status = await api('GET', ROUTES.onboarding.status, { token: accessToken });
    expect(status.body).toMatchObject({ completed: true, hasDraft: false });

    const profile = await api('GET', ROUTES.profile.me, { token: accessToken });
    expect(profile.status).toBe(200);
    expect(profile.body.profile).toMatchObject({ displayName: 'E2E User', fitnessGoal: 'lose_weight', weightKg: 70 });
  });

  it('logs out and immediately rejects the old access token', async () => {
    const logout = await api('POST', ROUTES.auth.logout, { token: accessToken });
    expect(logout.status).toBe(204);
    const after = await api('GET', ROUTES.profile.me, { token: accessToken });
    expect(after.status).toBe(401);
    expect(after.body.error.code).toBe('SESSION_REVOKED');
    const refresh = await api('POST', ROUTES.auth.refresh, { body: { refreshToken } });
    expect(refresh.status).toBe(401);
  });
});
