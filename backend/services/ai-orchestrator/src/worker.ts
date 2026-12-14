import express from 'express';
import type { Server } from 'node:http';
import { AI_PLAN_QUEUE } from '@fitzen/contracts';
import {
  closeServer,
  connectMongo,
  createRedis,
  createServiceLogger,
  exitAfterFatal,
  healthRouter,
  pingMongo,
  pingRedis,
  registerShutdown,
} from '@fitzen/backend-shared';
import { QueueProducer, createQueueWorker, handler } from '@fitzen/backend-shared/queue';
import { budgetLimits, createRedisBudget, createRedisImageBudget } from './budget';
import { loadConfig } from './config';
import { createContextClient } from './contextClient';
import { createImageProcessor } from './imageProcessor';
import { createImageProvider } from './images';
import { planGenerationJob, planImagesJob } from './jobs';
import { registerModels } from './models';
import { createPlanProcessor } from './planProcessor';
import { createProvider } from './providers';
import { announceAgents } from './telemetry';

const config = loadConfig();
const logging = createServiceLogger('ai-worker', config.LOG_LEVEL);
const { logger } = logging;

async function main() {
  const conn = await connectMongo({ uri: config.AI_MONGO_URI, dbName: config.AI_MONGO_DB, appName: 'fitzen-ai-worker', logger });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));
  const redis = createRedis(config.REDIS_URL, { role: 'worker', logger, name: 'ai-worker', requireTls: config.REDIS_REQUIRE_TLS });

  const provider = createProvider(config, logger);
  const live = provider?.name === 'groq';
  const imageProvider = createImageProvider(config, logger);
  const imageLive = imageProvider !== null && imageProvider.name !== 'mock';
  // Separate command connection: BullMQ workers block on their own connection.
  const producerRedis = createRedis(config.REDIS_URL, { role: 'command', logger, name: 'ai-worker-producer', requireTls: config.REDIS_REQUIRE_TLS });
  const producer = new QueueProducer(AI_PLAN_QUEUE, producerRedis, logger);
  const processImagesJob = createImageProcessor({
    models,
    provider: imageProvider,
    logger,
    budget: createRedisImageBudget({
      redis,
      live: imageLive,
      logger,
      limits: {
        dailyImages: config.AI_IMAGE_DAILY_LIMIT,
        userDailyImages: config.AI_IMAGE_USER_DAILY_LIMIT,
        costMicrosPerImage: imageLive ? Math.round(config.AI_IMAGE_COST_USD * 1_000_000) : 0,
        dailyCostUsd: config.AI_DAILY_COST_BUDGET_USD,
        providerRpm: config.AI_IMAGE_PROVIDER_RPM,
      },
    }),
  });
  const processPlanJob = createPlanProcessor({
    enqueueImages: imageProvider ? (job) => producer.add(planImagesJob, job) : undefined,
    models,
    provider,
    contextClient: createContextClient({ baseUrl: config.PROFILE_SERVICE_URL, secret: config.AI_CONTEXT_SECRET, timeoutMs: config.CONTEXT_TIMEOUT_MS, logger }),
    budget: createRedisBudget({ redis, live, logger, limits: budgetLimits(config, live) }),
    logger,
    maxTokens: config.AI_MAX_COMPLETION_TOKENS,
  });

  const worker = createQueueWorker({
    queueName: AI_PLAN_QUEUE,
    connection: redis,
    logger,
    concurrency: config.AI_WORKER_CONCURRENCY,
    limiter: { max: config.AI_JOBS_PER_MINUTE, duration: 60_000 },
    handlers: [
      handler(planGenerationJob, (data, job) =>
        processPlanJob(data, { id: job.id, attemptsMade: job.attemptsMade, maxAttempts: job.opts.attempts ?? 1 }),
      ),
      handler(planImagesJob, (data, job) =>
        processImagesJob(data, { id: job.id, attemptsMade: job.attemptsMade, maxAttempts: job.opts.attempts ?? 1 }),
      ),
    ],
  });

  let server: Server | undefined;
  const { isShuttingDown } = registerShutdown(logger, [
    { name: 'health-http', run: async () => server && closeServer(server) },
    { name: 'worker', run: () => worker.close() },
    { name: 'queue', run: () => producer.close() },
    { name: 'producer-redis', run: async () => { await producerRedis.quit(); } },
    { name: 'redis', run: () => redis.quit() },
    { name: 'mongo', run: () => conn.close() },
  ], { flushLogs: logging.flushLogs });

  const health = express();
  health.disable('x-powered-by');
  health.use(
    healthRouter(
      'ai-worker',
      {
        mongo: () => pingMongo(conn),
        redis: () => pingRedis(redis),
        worker: async () => {
          if (!worker.isRunning()) throw new Error('worker not running');
        },
      },
      isShuttingDown,
    ),
  );
  server = health.listen(config.AI_WORKER_HEALTH_PORT, config.AI_HOST, () => {
    logger.info(
      {
        queue: AI_PLAN_QUEUE,
        provider: config.AI_PROVIDER,
        live,
        model: provider?.model ?? null,
        imageProvider: config.AI_IMAGE_PROVIDER,
        imageModel: imageProvider?.model ?? null,
        healthPort: config.AI_WORKER_HEALTH_PORT,
      },
      'ai-worker started',
    );
    announceAgents(logger, ['nutrition', 'workout'], provider);
  });
}

main().catch((err: Error) => exitAfterFatal(logging, err, 'ai-worker failed to start'));
