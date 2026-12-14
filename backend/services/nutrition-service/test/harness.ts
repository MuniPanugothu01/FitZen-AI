import { inject } from 'vitest';
import { Types } from 'mongoose';
import { connectMongo, signInternalToken } from '@fitzen/backend-shared';
import { createApp } from '../src/app';
import { INTERNAL_AUDIENCE, loadConfig } from '../src/config';
import { NO_FOOD_SEARCH, type FoodSearch } from '../src/foodSearch';
import { registerModels } from '../src/models';
import { captureLogger, testSecret, uniqueSuffix } from '../../../test-support/helpers';

export async function createNutritionHarness(
  env: Record<string, string> = {},
  options: { foodSearch?: FoodSearch; now?: () => Date } = {},
) {
  const config = loadConfig({
    NODE_ENV: 'test',
    NUTRITION_MONGO_URI: inject('mongoUri'),
    NUTRITION_MONGO_DB: `fitzen_nutrition_${uniqueSuffix()}`,
    INTERNAL_AUTH_SECRET: testSecret(),
    ...env,
  } as NodeJS.ProcessEnv);
  const capture = captureLogger('nutrition-test');
  const conn = await connectMongo({
    uri: config.NUTRITION_MONGO_URI,
    dbName: config.NUTRITION_MONGO_DB,
    appName: 'nutrition-test',
    logger: capture.logger,
  });
  const models = registerModels(conn);
  await Promise.all(Object.values(models).map((m) => m.init()));
  const app = createApp({
    config,
    logger: capture.logger,
    conn,
    models,
    isShuttingDown: () => false,
    foodSearch: options.foodSearch ?? NO_FOOD_SEARCH,
    now: options.now,
  });

  return {
    app,
    models,
    logs: capture,
    newUserId: () => new Types.ObjectId().toHexString(),
    internal: (userId?: string, audience = INTERNAL_AUDIENCE) =>
      signInternalToken(config.INTERNAL_AUTH_SECRET, audience, { userId, sessionId: undefined, requestId: 'test-request-0001' }),
    async close() {
      await conn.dropDatabase();
      await conn.close();
    },
  };
}

export type NutritionHarness = Awaited<ReturnType<typeof createNutritionHarness>>;
