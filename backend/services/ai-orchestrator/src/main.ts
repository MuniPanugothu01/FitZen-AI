import type { Server } from 'node:http';
import { AI_PLAN_QUEUE } from '@fitzen/contracts';
import {
  closeServer,
  connectMongo,
  createCacheFromEnv,
  createRedis,
  createServiceLogger,
  exitAfterFatal,
  registerShutdown,
} from '@fitzen/backend-shared';
import { QueueProducer } from '@fitzen/backend-shared/queue';
import { createApp } from './app';
import { budgetLimits, createRedisBudget, createRedisImageBudget } from './budget';
import { createFoodPhotoService } from './foodPhotoService';
import { createImageProvider } from './images';
import { loadConfig } from './config';
import { createContextClient } from './contextClient';
import { createFoodService } from './foodService';
import { createHelpService } from './helpService';
import { createProvider } from './providers';
import { registerModels } from './models';
import { createPlanService } from './planService';
import { announceAgents } from './telemetry';

const config = loadConfig();
const logging = createServiceLogger('ai-orchestrator', config.LOG_LEVEL);
const { logger } = logging;

async function main() {
  const conn = await connectMongo({ uri: config.AI_MONGO_URI, dbName: config.AI_MONGO_DB, appName: 'fitzen-ai-orchestrator', logger });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));
  const redis = createRedis(config, { logger, name: 'ai-orchestrator' });
  const producer = new QueueProducer(AI_PLAN_QUEUE, redis, logger);

  const contextClient = createContextClient({ baseUrl: config.PROFILE_SERVICE_URL, secret: config.AI_CONTEXT_SECRET, timeoutMs: config.CONTEXT_TIMEOUT_MS, logger });
  const planService = createPlanService({
    models,
    producer,
    redis,
    contextClient,
    provider: config.AI_PROVIDER === 'disabled' ? null : config.AI_PROVIDER,
    maxRegenerationsPerDay: config.AI_MAX_PLAN_RUNS_PER_DAY,
    logger,
  });
  const provider = createProvider(config, logger);
  const live = provider?.name === 'groq';
  const foodService = createFoodService({
    redis,
    provider,
    budget: createRedisBudget({ redis, live, logger, limits: budgetLimits(config, live) }),
    contextClient,
    cache: createCacheFromEnv(config, 'fitzen:ai', logger),
    logger,
    maxTokens: config.AI_MAX_COMPLETION_TOKENS,
  });

  let server: Server | undefined;
  const { isShuttingDown } = registerShutdown(logger, [
    { name: 'http', run: async () => server && closeServer(server) },
    { name: 'queue', run: () => producer.close() },
    { name: 'redis', run: async () => { await redis.quit(); } },
    { name: 'mongo', run: () => conn.close() },
  ], { flushLogs: logging.flushLogs });

  const imageProvider = createImageProvider(config, logger);
  const imageLive = imageProvider !== null && imageProvider.name !== 'mock';
  const foodPhotoService = createFoodPhotoService({
    models,
    provider: imageProvider,
    logger,
    budget: createRedisImageBudget({
      redis,
      live: imageLive,
      logger,
      scope: 'food-photos',
      limits: {
        dailyImages: config.AI_FOOD_PHOTO_DAILY_LIMIT,
        userDailyImages: config.AI_FOOD_PHOTO_USER_DAILY_LIMIT,
        costMicrosPerImage: imageLive ? Math.round(config.AI_IMAGE_COST_USD * 1_000_000) : 0,
        dailyCostUsd: config.AI_DAILY_COST_BUDGET_USD,
        providerRpm: config.AI_IMAGE_PROVIDER_RPM,
      },
    }),
  });

  const helpService = createHelpService({
    redis,
    provider,
    budget: createRedisBudget({ redis, live, logger, limits: budgetLimits(config, live) }),
    logger,
    maxTokens: config.AI_MAX_COMPLETION_TOKENS,
  });

  const app = createApp({ config, logger, conn, redis, planService, foodService, foodPhotoService, helpService, isShuttingDown });
  server = app.listen(config.AI_PORT, config.AI_HOST, () => {
    logger.info({ host: config.AI_HOST, port: config.AI_PORT, provider: config.AI_PROVIDER }, 'ai-orchestrator listening');
    announceAgents(logger, ['food_estimate', 'food_suggest', 'help_route', 'help_support', 'help_nutrition', 'help_workout'], provider);
  });
}

main().catch((err: Error) => exitAfterFatal(logging, err, 'ai-orchestrator failed to start'));
