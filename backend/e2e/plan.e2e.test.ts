/**
 * Phase 2 acceptance flow through the public gateway, for two users:
 * register -> verify -> onboarding submit -> profile-service plan outbox ->
 * relay -> ai-plan queue -> orchestrator worker (mock provider, context from
 * profile-service) -> GET /v1/ai/plan shows the user's own ready plan.
 */
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import type { Server } from 'node:http';
import { randomBytes } from 'node:crypto';
import { AI_PLAN_QUEUE, PlanStatusResponseSchema, ROUTES } from '@fitzen/contracts';
import { connectMongo, createRedis } from '@fitzen/backend-shared';
import { QueueProducer, createQueueWorker, handler } from '@fitzen/backend-shared/queue';
import { createGatewayApp } from '../gateway/src/app';
import { createVerifier } from '../gateway/src/accessToken';
import { loadConfig as loadGatewayConfig } from '../gateway/src/config';
import { createAuthHarness, type AuthHarness } from '../services/auth-service/test/harness';
import { createApp as createProfileApp } from '../services/profile-service/src/app';
import { loadConfig as loadProfileConfig } from '../services/profile-service/src/config';
import { registerModels as registerProfileModels } from '../services/profile-service/src/models';
import { startPlanRequestRelay } from '../services/profile-service/src/planRequestRelay';
import { createApp as createAiApp } from '../services/ai-orchestrator/src/app';
import { createRedisBudget } from '../services/ai-orchestrator/src/budget';
import { loadConfig as loadAiConfig } from '../services/ai-orchestrator/src/config';
import { createContextClient } from '../services/ai-orchestrator/src/contextClient';
import { createFoodPhotoService } from '../services/ai-orchestrator/src/foodPhotoService';
import { createFoodService } from '../services/ai-orchestrator/src/foodService';
import { planGenerationJob } from '../services/ai-orchestrator/src/jobs';
import { registerModels as registerAiModels } from '../services/ai-orchestrator/src/models';
import { createPlanProcessor } from '../services/ai-orchestrator/src/planProcessor';
import { createPlanService } from '../services/ai-orchestrator/src/planService';
import { MockProvider } from '../services/ai-orchestrator/src/providers';
import { validPayload } from '../../packages/contracts/test/fixtures';
import { captureLogger, testEncryptionKey, testSecret, uniqueSuffix, waitFor } from '../test-support/helpers';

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
  const suffix = uniqueSuffix();
  const contextSecret = testSecret();
  const redisUrl = inject('redisUrl');

  const profileLogs = captureLogger('profile-e2e');
  const profileConfig = loadProfileConfig({
    NODE_ENV: 'test',
    PROFILE_MONGO_URI: inject('mongoUri'),
    PROFILE_MONGO_DB: `fitzen_profiles_${suffix}`,
    INTERNAL_AUTH_SECRET: auth.config.INTERNAL_AUTH_SECRET,
    PROFILE_FIELD_ENCRYPTION_KEY: testEncryptionKey(),
    AI_CONTEXT_SECRET: contextSecret,
    AI_PLAN_ENQUEUE_ENABLED: 'true',
    REDIS_URL: redisUrl,
  } as NodeJS.ProcessEnv);
  const profileConn = await connectMongo({ uri: profileConfig.PROFILE_MONGO_URI, dbName: profileConfig.PROFILE_MONGO_DB, appName: 'p', logger: profileLogs.logger });
  const profileModels = registerProfileModels(profileConn);
  await Promise.all(Object.values(profileModels).map((m) => m.init()));
  const profileUrl = await listen(
    createProfileApp({ config: profileConfig, logger: profileLogs.logger, conn: profileConn, models: profileModels, isShuttingDown: () => false }),
  );
  const relayRedis = createRedis(redisUrl, { role: 'command', logger: profileLogs.logger, name: 'relay-e2e' });
  const relayProducer = new QueueProducer(AI_PLAN_QUEUE, relayRedis, profileLogs.logger);
  const relay = startPlanRequestRelay({ models: profileModels, producer: relayProducer, logger: profileLogs.logger, intervalMs: 200 });

  const aiLogs = captureLogger('ai-e2e');
  const aiConfig = loadAiConfig({
    NODE_ENV: 'test',
    AI_MONGO_URI: inject('mongoUri'),
    AI_MONGO_DB: `fitzen_ai_${suffix}`,
    REDIS_URL: redisUrl,
    INTERNAL_AUTH_SECRET: auth.config.INTERNAL_AUTH_SECRET,
    AI_CONTEXT_SECRET: contextSecret,
    PROFILE_SERVICE_URL: profileUrl,
  } as NodeJS.ProcessEnv);
  const aiConn = await connectMongo({ uri: aiConfig.AI_MONGO_URI, dbName: aiConfig.AI_MONGO_DB, appName: 'ai', logger: aiLogs.logger });
  const aiModels = registerAiModels(aiConn);
  await Promise.all(Object.values(aiModels).map((m) => m.init()));
  const aiRedis = createRedis(redisUrl, { role: 'command', logger: aiLogs.logger, name: 'ai-e2e' });
  const aiWorkerRedis = createRedis(redisUrl, { role: 'worker', logger: aiLogs.logger, name: 'ai-worker-e2e' });
  const aiProducer = new QueueProducer(AI_PLAN_QUEUE, aiRedis, aiLogs.logger);
  const contextClient = createContextClient({ baseUrl: profileUrl, secret: contextSecret, timeoutMs: 4_000 });
  const provider = new MockProvider();
  const budget = createRedisBudget({
    redis: aiRedis,
    live: false,
    logger: aiLogs.logger,
    limits: { dailyTokens: 1e6, userDailyTokens: 1e5, dailyCostUsd: 1, priceInputPerM: 0, priceOutputPerM: 0, providerRpm: 100 },
  });
  const processPlanJob = createPlanProcessor({
    models: aiModels,
    contextClient,
    provider,
    budget,
    logger: aiLogs.logger,
    maxTokens: 1_000,
  });
  const worker = createQueueWorker({
    queueName: AI_PLAN_QUEUE,
    connection: aiWorkerRedis,
    logger: aiLogs.logger,
    concurrency: 2,
    handlers: [handler(planGenerationJob, (data, job) => processPlanJob(data, { id: job.id, attemptsMade: job.attemptsMade, maxAttempts: job.opts.attempts ?? 1 }))],
  });
  const planService = createPlanService({ models: aiModels, producer: aiProducer, redis: aiRedis, contextClient, provider: 'mock', maxRegenerationsPerDay: 3, logger: aiLogs.logger });
  const foodService = createFoodService({ redis: aiRedis, provider, budget, contextClient, logger: aiLogs.logger, maxTokens: 1_000 });
  const aiUrl = await listen(
    createAiApp({
      config: aiConfig,
      logger: aiLogs.logger,
      conn: aiConn,
      redis: aiRedis,
      planService,
      foodService,
      foodPhotoService: createFoodPhotoService({ models: aiModels, provider: null, budget: { reserve: async () => {} }, logger: aiLogs.logger }),
      isShuttingDown: () => false,
    }),
  );

  cleanup.push(async () => {
    await relay.stop();
    await worker.close();
    await aiProducer.queue.obliterate({ force: true }).catch(() => {});
    await aiProducer.close();
    await relayProducer.close();
    await relayRedis.quit();
    await aiRedis.quit();
    await aiWorkerRedis.quit();
    await profileConn.dropDatabase();
    await profileConn.close();
    await aiConn.dropDatabase();
    await aiConn.close();
  });

  const gatewayLogs = captureLogger('gateway-e2e');
  const gatewayConfig = loadGatewayConfig({
    NODE_ENV: 'test',
    REDIS_URL: redisUrl,
    JWT_PUBLIC_KEY: auth.config.JWT_PUBLIC_KEY,
    INTERNAL_AUTH_SECRET: auth.config.INTERNAL_AUTH_SECRET,
    AUTH_SERVICE_URL: authUrl,
    PROFILE_SERVICE_URL: profileUrl,
    AI_ORCHESTRATOR_URL: aiUrl,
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

async function registerAndOnboard(name: string, overrides: Parameters<typeof validPayload>[0]) {
  const email = `plan-${name.toLowerCase()}-${Date.now()}@example.com`;
  const reg = await api('POST', ROUTES.auth.register, { body: { displayName: name, email, password: 'e2e-strong-password' } });
  expect(reg.status).toBe(202);
  const mailbox = await waitFor(async () => {
    const res = await api('GET', `${ROUTES.dev.mailbox}?email=${encodeURIComponent(email)}`);
    return res.status === 200 && res.body.messages.length > 0 ? res.body : null;
  });
  const code = /\b(\d{4})\b/.exec(mailbox.messages[0].text)![1];
  const verified = await api('POST', ROUTES.auth.verifyEmail, { body: { email, code } });
  expect(verified.status).toBe(200);
  const token: string = verified.body.tokens.accessToken;
  const userId: string = verified.body.user.id;

  const submit = await api('PUT', ROUTES.onboarding.submit, {
    token,
    body: validPayload({ displayName: name, ...overrides }),
    headers: { 'idempotency-key': randomBytes(16).toString('hex') },
  });
  expect(submit.status).toBe(201);
  return { token, userId, targets: submit.body.targets };
}

describe('Phase 2 acceptance flow: onboarding to plan status (two users)', () => {
  let alice: Awaited<ReturnType<typeof registerAndOnboard>>;
  let bob: Awaited<ReturnType<typeof registerAndOnboard>>;

  it('both users register, verify and complete onboarding', async () => {
    alice = await registerAndOnboard('Alice', { diet: 'vegetarian', allergies: ['peanuts'] });
    bob = await registerAndOnboard('Bob', { diet: 'vegan', workoutLocation: 'home', injuries: ['knee'], healthDataConsent: true, healthConditions: ['none'] });
    expect(alice.userId).not.toBe(bob.userId);
  });

  it('onboarding does not wait for the plan, and the plan becomes ready in the background', async () => {
    const first = await api('GET', ROUTES.ai.plan, { token: alice.token });
    expect(first.status).toBe(200);
    expect(['none', 'queued', 'generating', 'ready']).toContain(first.body.status);

    for (const user of [alice, bob]) {
      const ready = await waitFor(async () => {
        const res = await api('GET', ROUTES.ai.plan, { token: user.token });
        return res.body?.status === 'ready' ? res.body : null;
      }, 30_000);
      const plan = PlanStatusResponseSchema.parse(ready);
      expect(plan.provider).toBe('mock');
      expect(plan.profileVersion).toBe(1);
      expect(plan.plan?.nutrition?.dailyCalories).toBe(user.targets.calories);
      expect(plan.plan?.workout?.sessions.length).toBe(plan.plan?.workout?.sessionsPerWeek);
    }
  });

  it("each user sees only their own plan, built from their own profile", async () => {
    const a = PlanStatusResponseSchema.parse((await api('GET', ROUTES.ai.plan, { token: alice.token })).body);
    const b = PlanStatusResponseSchema.parse((await api('GET', ROUTES.ai.plan, { token: bob.token })).body);
    expect(a.plan?.nutrition?.dailyCalories).toBe(alice.targets.calories);
    expect(b.plan?.nutrition?.dailyCalories).toBe(bob.targets.calories);
    const bobText = JSON.stringify(b.plan).toLowerCase();
    expect(bobText).not.toMatch(/paneer|yogurt|chicken|salmon|barbell|lunge|jump/);
    const aliceText = JSON.stringify(a.plan).toLowerCase();
    expect(aliceText).not.toMatch(/peanut|chicken|salmon/);
  });

  it('rejects unauthenticated plan reads and spoofed service headers', async () => {
    expect((await api('GET', ROUTES.ai.plan)).status).toBe(401);
    const spoof = await api('GET', ROUTES.ai.plan, { token: bob.token, headers: { 'x-service-auth': 'forged', 'x-user-id': alice.userId } });
    expect(spoof.status).toBe(200);
    expect(spoof.body.plan.nutrition.dailyCalories).toBe(bob.targets.calories);
    // The internal context route is not exposed by the gateway.
    const internal = await api('GET', `/internal/v1/users/${alice.userId}/ai-context?purpose=plan_generation`, { token: bob.token });
    expect(internal.status).toBe(404);
  });

  it('a user can request a fresh plan through the gateway', async () => {
    const res = await api('POST', ROUTES.ai.regeneratePlan, { token: alice.token });
    expect(res.status).toBe(202);
    const ready = await waitFor(async () => {
      const r = await api('GET', ROUTES.ai.plan, { token: alice.token });
      return r.body?.status === 'ready' && r.body.updatedAt !== null ? r.body : null;
    }, 30_000);
    expect(ready.status).toBe('ready');
  });
});
