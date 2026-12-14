import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { randomBytes } from 'node:crypto';
import { DayLogResponseSchema, ROUTES, entryPath, favoritePath, type FoodItemInput } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER, type Cache } from '@fitzen/backend-shared';
import { captureLogger } from '../../../test-support/helpers';
import { createOffFoodSearch, offHitToFood, type FoodSearch } from '../src/foodSearch';
import { createNutritionHarness, type NutritionHarness } from './harness';

const NOW = new Date('2026-12-11T06:00:00Z');
const TODAY = '2026-12-11';
const searchStub: FoodSearch = {
  search: vi.fn(async (q: string) => [
    {
      name: `Result for ${q}`,
      kind: 'food' as const,
      source: 'off' as const,
      sourceId: '123',
      brand: null,
      servingLabel: '100 g',
      servingGrams: 100,
      kcal: 90,
      carbsG: 4,
      proteinG: 9,
      fatG: 4,
      fiberG: null,
      sugarG: 3,
      imageUrl: null,
      ingredients: [],
      steps: [],
    },
  ]),
};

let h: NutritionHarness;
beforeAll(async () => {
  h = await createNutritionHarness({ NUTRITION_ENTRIES_PER_DAY: '10' }, { foodSearch: searchStub, now: () => NOW });
});
afterAll(async () => {
  await h?.close();
});

const key = () => randomBytes(12).toString('hex');
const as = async (userId: string | undefined) => ({ [INTERNAL_AUTH_HEADER]: await h.internal(userId) });

const oats: FoodItemInput = {
  name: 'Oat porridge',
  kind: 'meal',
  source: 'ai',
  servingLabel: '1 bowl (250 g)',
  servingGrams: 250,
  kcal: 320,
  carbsG: 54,
  proteinG: 11,
  fatG: 7,
  fiberG: 8,
  sugarG: 6,
};
const yogurt: FoodItemInput = {
  name: 'Greek yogurt',
  kind: 'food',
  source: 'off',
  sourceId: '9310653103609',
  servingLabel: '1 serving (160 g)',
  servingGrams: 160,
  kcal: 138,
  carbsG: 6.2,
  proteinG: 13.8,
  fatG: 6.4,
};

async function log(userId: string, body: object, idempotencyKey = key()) {
  return request(h.app).post(ROUTES.nutrition.entries).set(await as(userId)).set('idempotency-key', idempotencyKey).send(body);
}

describe('authentication', () => {
  it('needs a signed-in user and a token for this service', async () => {
    expect((await request(h.app).get(`${ROUTES.nutrition.day}?date=${TODAY}`).set(await as(undefined))).status).toBe(401);
    const wrongAudience = await request(h.app)
      .get(`${ROUTES.nutrition.day}?date=${TODAY}`)
      .set(INTERNAL_AUTH_HEADER, await h.internal(h.newUserId(), 'social-service'));
    expect(wrongAudience.status).toBe(401);
  });
});

describe('day log', () => {
  it('logs servings, totals the day, and keeps each user separate', async () => {
    const alice = h.newUserId();
    const bob = h.newUserId();
    const first = await log(alice, { date: TODAY, slot: 'breakfast', servings: 1.5, food: oats });
    expect(first.status, JSON.stringify(first.body)).toBe(201);
    expect(first.body.totals).toEqual({ kcal: 480, carbsG: 81, proteinG: 16.5, fatG: 10.5, fiberG: 12, sugarG: 9 });
    await log(alice, { date: TODAY, slot: 'snack', food: yogurt });

    const day = DayLogResponseSchema.parse((await request(h.app).get(`${ROUTES.nutrition.day}?date=${TODAY}`).set(await as(alice))).body);
    expect(day.entries.map((e) => e.slot)).toEqual(['breakfast', 'snack']);
    expect(day.totals).toMatchObject({ kcal: 618, proteinG: 30.3 });
    expect(first.headers['cache-control']).toBe('no-store');

    const bobDay = await request(h.app).get(`${ROUTES.nutrition.day}?date=${TODAY}`).set(await as(bob));
    expect(bobDay.body.entries).toEqual([]);
    expect((await request(h.app).delete(entryPath(first.body.id)).set(await as(bob))).status).toBe(404);
    expect((await request(h.app).delete(entryPath(first.body.id)).set(await as(alice))).status).toBe(204);
    const after = await request(h.app).get(`${ROUTES.nutrition.day}?date=${TODAY}`).set(await as(alice));
    expect(after.body.totals.kcal).toBe(138);
  });

  it('replays a retried log instead of adding it twice', async () => {
    const userId = h.newUserId();
    const k = key();
    const body = { date: TODAY, slot: 'lunch', food: oats };
    expect((await log(userId, body, k)).status).toBe(201);
    const again = await log(userId, body, k);
    expect(again.status).toBe(200);
    expect(again.headers['idempotent-replayed']).toBe('true');
    expect((await log(userId, { ...body, slot: 'dinner' }, k)).status).toBe(422);
    const day = await request(h.app).get(`${ROUTES.nutrition.day}?date=${TODAY}`).set(await as(userId));
    expect(day.body.entries).toHaveLength(1);
  });

  it('rejects bad input: missing key, impossible numbers, extra fields, far-off dates', async () => {
    const userId = h.newUserId();
    const noKey = await request(h.app).post(ROUTES.nutrition.entries).set(await as(userId)).send({ date: TODAY, slot: 'lunch', food: oats });
    expect(noKey.status).toBe(400);
    expect((await log(userId, { date: TODAY, slot: 'lunch', food: { ...oats, kcal: -5 } })).status).toBe(400);
    expect((await log(userId, { date: TODAY, slot: 'lunch', food: oats, userId: h.newUserId() })).status).toBe(400);
    expect((await log(userId, { date: '2026-02-30', slot: 'lunch', food: oats })).status).toBe(400);
    expect((await log(userId, { date: '2024-01-01', slot: 'lunch', food: oats })).status).toBe(400);
    expect((await log(userId, { date: '2026-12-20', slot: 'lunch', food: oats })).status).toBe(400);
  });

  it('caps entries per day', async () => {
    const userId = h.newUserId();
    for (let i = 0; i < 10; i += 1) expect((await log(userId, { date: TODAY, slot: 'snack', food: yogurt })).status).toBe(201);
    expect((await log(userId, { date: TODAY, slot: 'snack', food: yogurt })).status).toBe(429);
  });
});

describe('liked, recently and history', () => {
  it('tracks recent foods per kind, likes and unlikes, and pages history', async () => {
    const userId = h.newUserId();
    await log(userId, { date: TODAY, slot: 'breakfast', food: oats });
    await log(userId, { date: TODAY, slot: 'snack', food: yogurt });
    await log(userId, { date: TODAY, slot: 'snack', food: yogurt });

    const recentFood = await request(h.app).get(`${ROUTES.nutrition.recent}?kind=food`).set(await as(userId));
    expect(recentFood.body.foods.map((f: { food: { name: string } }) => f.food.name)).toEqual(['Greek yogurt']);
    const recentAll = await request(h.app).get(ROUTES.nutrition.recent).set(await as(userId));
    expect(recentAll.body.foods).toHaveLength(2);

    const liked = await request(h.app).put(ROUTES.nutrition.favorites).set(await as(userId)).send({ food: oats });
    expect(liked.status).toBe(200);
    expect(liked.body).toMatchObject({ liked: true, food: { name: 'Oat porridge' } });
    const favorites = await request(h.app).get(`${ROUTES.nutrition.favorites}?kind=meal`).set(await as(userId));
    expect(favorites.body.foods).toHaveLength(1);
    const day = await request(h.app).get(`${ROUTES.nutrition.day}?date=${TODAY}`).set(await as(userId));
    expect(day.body.entries[0].liked).toBe(true);

    expect((await request(h.app).delete(favoritePath(liked.body.key)).set(await as(userId))).status).toBe(204);
    expect((await request(h.app).get(ROUTES.nutrition.favorites).set(await as(userId))).body.foods).toEqual([]);
    expect((await request(h.app).get(`${ROUTES.nutrition.favorites}?kind=drinks`).set(await as(userId))).status).toBe(400);

    const history = await request(h.app).get(`${ROUTES.nutrition.history}?kind=food`).set(await as(userId));
    expect(history.body.entries).toHaveLength(2);
    expect(history.body.nextCursor).toBeNull();
  });
});

describe('food search', () => {
  it('searches through the provider and validates the query', async () => {
    const userId = h.newUserId();
    const res = await request(h.app).get(`${ROUTES.nutrition.foodSearch}?q=greek%20yogurt`).set(await as(userId));
    expect(res.status).toBe(200);
    expect(res.body.foods[0].name).toBe('Result for greek yogurt');
    expect((await request(h.app).get(`${ROUTES.nutrition.foodSearch}?q=a`).set(await as(userId))).status).toBe(400);
  });

  it('maps Open Food Facts products to one serving and skips unusable ones', () => {
    const food = offHitToFood({
      code: '0894700010335',
      product_name: 'Greek Yogurt Mango',
      brands: 'xx:Chobani',
      serving_size: '1 container (150 g)',
      serving_quantity: '150.0',
      image_front_small_url: 'https://images.openfoodfacts.org/x.jpg',
      nutriments: { 'energy-kcal_100g': 86.67, carbohydrates_100g: 10, proteins_100g: 7.33, fat_100g: 1.67, sugars_100g: 9.33 },
    });
    expect(food).toMatchObject({ brand: 'Chobani', servingGrams: 150, kcal: 130, carbsG: 15, proteinG: 11, fatG: 2.5, fiberG: null, sugarG: 14 });
    expect(offHitToFood({ product_name: 'No energy', nutriments: {} })).toBeNull();
    expect(offHitToFood({ product_name: 'Plain', nutriments: { 'energy-kcal_100g': 50 } })).toMatchObject({ servingLabel: '100 g', servingGrams: 100 });
  });

  it('caches results, identifies itself, and stays under the upstream rate limit', async () => {
    const store = new Map<string, unknown>();
    const cache: Cache = {
      enabled: true,
      get: async <T,>(k: string) => (store.get(k) as T) ?? null,
      set: async (k, v) => {
        store.set(k, v);
      },
    };
    const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      new Response(JSON.stringify({ hits: [{ product_name: 'Milk', nutriments: { 'energy-kcal_100g': 64 } }] }), { status: 200 }),
    );
    const search = createOffFoodSearch({
      baseUrl: 'https://search.test',
      userAgent: 'FitZen/1.0 (test@example.com)',
      timeoutMs: 2_000,
      perMinute: 2,
      cache,
      logger: captureLogger('off-test').logger,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: () => 0,
    });
    expect((await search.search('Milk'))[0]?.name).toBe('Milk');
    expect((await search.search('  milk ')).length).toBe(1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect((fetchImpl.mock.calls[0]![1]!.headers as Record<string, string>)['user-agent']).toBe('FitZen/1.0 (test@example.com)');
    await search.search('bread');
    expect(await search.search('rice')).toEqual([]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
