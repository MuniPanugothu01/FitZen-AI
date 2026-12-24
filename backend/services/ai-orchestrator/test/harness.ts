import { inject } from 'vitest';
import type { Server } from 'node:http';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { AI_PLAN_QUEUE, ROUTES } from '@fitzen/contracts';
import { connectMongo, createRedis, INTERNAL_AUTH_HEADER, signInternalToken, type Cache } from '@fitzen/backend-shared';
import { QueueProducer, createQueueWorker, handler } from '@fitzen/backend-shared/queue';
import { createApp as createProfileApp } from '../../profile-service/src/app';
import { loadConfig as loadProfileConfig } from '../../profile-service/src/config';
import { registerModels as registerProfileModels } from '../../profile-service/src/models';
import { validPayload } from '../../../../packages/contracts/test/fixtures';
import { captureLogger, TEST_UPSTASH_ENV, testEncryptionKey, testSecret, uniqueSuffix } from '../../../test-support/helpers';
import { createApp } from '../src/app';
import { createRedisBudget, createRedisImageBudget, type BudgetLimits, type ImageBudgetLimits } from '../src/budget';
import { INTERNAL_AUDIENCE, loadConfig } from '../src/config';
import { createContextClient } from '../src/contextClient';
import { createFoodPhotoService } from '../src/foodPhotoService';
import { createFoodService } from '../src/foodService';
import { createHelpService } from '../src/helpService';
import { createImageProcessor } from '../src/imageProcessor';
import type { ImageProvider } from '../src/images';
import { planGenerationJob, planImagesJob } from '../src/jobs';
import { registerModels } from '../src/models';
import { createPlanProcessor } from '../src/planProcessor';
import { createPlanService } from '../src/planService';
import { MockProvider, type LlmProvider } from '../src/providers';

export type HarnessOptions = {
  provider?: LlmProvider | null;
  budget?: Partial<BudgetLimits>;
  maxRegenerationsPerDay?: number;
  /** Meal photos are off unless an image provider is given. */
  imageProvider?: ImageProvider | null;
  imageBudget?: Partial<ImageBudgetLimits>;
  cache?: Cache;
};

/**
 * Real profile-service (HTTP on an ephemeral port) + orchestrator API + plan
 * processor, on isolated Mongo databases and a unique Redis queue prefix.
 */
export async function createAiHarness(options: HarnessOptions = {}) {
  const suffix = uniqueSuffix();
  const internalSecret = testSecret();
  const contextSecret = testSecret();
  const logs = captureLogger('ai-test');

  const profileConfig = loadProfileConfig({
    NODE_ENV: 'test',
    PROFILE_MONGO_URI: inject('mongoUri'),
    PROFILE_MONGO_DB: `fitzen_profiles_${suffix}`,
    INTERNAL_AUTH_SECRET: internalSecret,
    PROFILE_FIELD_ENCRYPTION_KEY: testEncryptionKey(),
    AI_CONTEXT_SECRET: contextSecret,
  } as NodeJS.ProcessEnv);
  const profileConn = await connectMongo({ uri: profileConfig.PROFILE_MONGO_URI, dbName: profileConfig.PROFILE_MONGO_DB, appName: 'p', logger: logs.logger });
  const profileModels = registerProfileModels(profileConn);
  await Promise.all(Object.values(profileModels).map((m) => m.init()));
  const profileApp = createProfileApp({ config: profileConfig, logger: logs.logger, conn: profileConn, models: profileModels, isShuttingDown: () => false });
  const profileServer = await new Promise<Server>((resolve) => {
    const s = profileApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  const address = profileServer.address();
  const profileUrl = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;

  const config = loadConfig({
    NODE_ENV: 'test',
    AI_MONGO_URI: inject('mongoUri'),
    AI_MONGO_DB: `fitzen_ai_${suffix}`,
    ...TEST_UPSTASH_ENV,
    INTERNAL_AUTH_SECRET: internalSecret,
    AI_CONTEXT_SECRET: contextSecret,
    PROFILE_SERVICE_URL: profileUrl,
  } as NodeJS.ProcessEnv);
  const conn = await connectMongo({ uri: config.AI_MONGO_URI, dbName: config.AI_MONGO_DB, appName: 'ai', logger: logs.logger });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));
  const redis = createRedis(config, { logger: logs.logger, name: 'ai-test' });
  const workerRedis = createRedis(config, { logger: logs.logger, name: 'ai-test-worker' });
  // Unique queue per harness so parallel files never share jobs.
  const queueName = `${AI_PLAN_QUEUE}-${suffix}`;
  const job = { ...planGenerationJob, queue: queueName };
  const imagesJob = { ...planImagesJob, queue: queueName };
  const producer = new QueueProducer(queueName, redis, logs.logger);
  const realAdd = producer.add.bind(producer);
  producer.add = ((def: { name: string }, data: never) =>
    def.name === imagesJob.name ? realAdd(imagesJob, data) : realAdd(job, data)) as typeof producer.add;

  const contextClient = createContextClient({ baseUrl: profileUrl, secret: contextSecret, timeoutMs: 4_000 });
  const provider = options.provider === undefined ? new MockProvider() : options.provider;
  const budget = createRedisBudget({
    redis,
    live: false,
    logger: logs.logger,
    limits: {
      dailyTokens: 1_000_000,
      userDailyTokens: 100_000,
      dailyCostUsd: 1,
      priceInputPerM: 0,
      priceOutputPerM: 0,
      providerRpm: 100,
      ...options.budget,
    },
  });
  const imageProvider = options.imageProvider ?? null;
  const processImagesJob = createImageProcessor({
    models,
    provider: imageProvider,
    logger: logs.logger,
    budget: createRedisImageBudget({
      redis,
      live: false,
      logger: logs.logger,
      limits: { dailyImages: 1_000, userDailyImages: 100, costMicrosPerImage: 0, dailyCostUsd: 1, providerRpm: 100, ...options.imageBudget },
    }),
  });
  const processPlanJob = createPlanProcessor({
    models,
    contextClient,
    provider,
    budget,
    logger: logs.logger,
    maxTokens: 1_000,
    enqueueImages: imageProvider ? (data) => producer.add(planImagesJob, data) : undefined,
  });
  const planService = createPlanService({
    models,
    producer,
    redis,
    contextClient,
    provider: provider ? provider.name : null,
    maxRegenerationsPerDay: options.maxRegenerationsPerDay ?? 3,
    logger: logs.logger,
  });
  const foodService = createFoodService({ redis, provider, budget, contextClient, cache: options.cache, logger: logs.logger, maxTokens: 1_000 });
  const foodPhotoService = createFoodPhotoService({
    models,
    provider: imageProvider,
    logger: logs.logger,
    budget: createRedisImageBudget({
      redis,
      live: false,
      logger: logs.logger,
      scope: 'food-photos',
      limits: { dailyImages: 1_000, userDailyImages: 100, costMicrosPerImage: 0, dailyCostUsd: 1, providerRpm: 100, ...options.imageBudget },
    }),
  });
  const helpService = createHelpService({ redis, provider, budget, logger: logs.logger, maxTokens: 1_000 });
  const app = createApp({ config, logger: logs.logger, conn, redis, planService, foodService, foodPhotoService, helpService, isShuttingDown: () => false });

  let worker: ReturnType<typeof createQueueWorker> | undefined;

  return {
    app,
    config,
    models,
    profileModels,
    producer,
    queueName,
    job,
    logs,
    processPlanJob,
    processImagesJob,
    imagesJob,
    redis,
    newUserId: () => randomBytes(12).toString('hex'),
    internal: (userId?: string) => signInternalToken(internalSecret, INTERNAL_AUDIENCE, { userId, requestId: 'test-request-0003' }),
    async onboard(userId: string, overrides: Parameters<typeof validPayload>[0] = {}) {
      const token = await signInternalToken(internalSecret, 'profile-service', { userId, requestId: 'test-request-0004' });
      const res = await request(profileApp)
        .put(ROUTES.onboarding.submit)
        .set(INTERNAL_AUTH_HEADER, token)
        .set('idempotency-key', randomBytes(16).toString('hex'))
        .send(validPayload(overrides));
      if (res.status !== 201) throw new Error(`onboarding failed: ${res.status} ${JSON.stringify(res.body)}`);
      return res.body;
    },
    async patchProfile(userId: string, body: Record<string, unknown>) {
      const token = await signInternalToken(internalSecret, 'profile-service', { userId, requestId: 'test-request-0005' });
      return request(profileApp).patch(ROUTES.profile.me).set(INTERNAL_AUTH_HEADER, token).send(body);
    },
    startWorker() {
      worker = createQueueWorker({
        queueName,
        connection: workerRedis,
        logger: logs.logger,
        concurrency: 2,
        handlers: [
          handler(job, (data, j) => processPlanJob(data, { id: j.id, attemptsMade: j.attemptsMade, maxAttempts: j.opts.attempts ?? 1 })),
          handler(imagesJob, (data, j) => processImagesJob(data, { id: j.id, attemptsMade: j.attemptsMade, maxAttempts: j.opts.attempts ?? 1 })),
        ],
      });
      return worker;
    },
    async close() {
      await worker?.close();
      await producer.queue.obliterate({ force: true }).catch(() => {});
      await producer.close();
      await new Promise((resolve) => profileServer.close(resolve));
      await conn.dropDatabase();
      await conn.close();
      await profileConn.dropDatabase();
      await profileConn.close();
      await redis.quit();
      await workerRedis.quit();
    },
  };
}
export type AiHarness = Awaited<ReturnType<typeof createAiHarness>>;
