import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { ROUTES } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER, type Cache } from '@fitzen/backend-shared';
import { checkNumbers } from '../src/agents/foodAgents';
import { reconcile } from '../src/foodService';
import type { ImageProvider } from '../src/images';
import { MockProvider, ProviderError, type StructuredRequest } from '../src/providers';
import { createAiHarness, type AiHarness } from './harness';

function memoryCache(): Cache & { store: Map<string, unknown> } {
  const store = new Map<string, unknown>();
  return {
    enabled: true,
    store,
    async get<T>(key: string) {
      return (store.get(key) as T | undefined) ?? null;
    },
    async set(key: string, value: unknown) {
      store.set(key, value);
    },
  };
}

const estimateItem = (over: Record<string, unknown> = {}) => ({
  name: 'Idli',
  isDish: false,
  servingLabel: '2 pieces (80 g)',
  servingGrams: 80,
  kcal: 150,
  carbsG: 30,
  proteinG: 4,
  fatG: 0.5,
  fiberG: 1.5,
  sugarG: 0.4,
  ...over,
});

describe('food number checks', () => {
  it('rejects physically impossible energy and macro mass', () => {
    expect(checkNumbers('x', { servingGrams: 100, kcal: 1_000, carbsG: 10, proteinG: 10, fatG: 10 }).map((v) => v.rule)).toEqual(['energy_density']);
    expect(checkNumbers('x', { servingGrams: 50, kcal: 200, carbsG: 40, proteinG: 20, fatG: 5 }).map((v) => v.rule)).toEqual(['macro_mass']);
    expect(checkNumbers('x', { servingGrams: 80, kcal: 140, carbsG: 30, proteinG: 4, fatG: 0.5 })).toEqual([]);
  });

  it('derives calories from macros and caps fiber and sugar at carbs', () => {
    const fixed = reconcile({ kcal: 900, carbsG: 10, proteinG: 10, fatG: 10, fiberG: 30, sugarG: 12 });
    expect(fixed).toMatchObject({ kcal: 170, fiberG: 10, sugarG: 10 });
  });
});

describe('food AI endpoints', () => {
  let h: AiHarness;
  let calls: StructuredRequest[];
  let reply: (req: StructuredRequest) => unknown;
  const cache = memoryCache();

  beforeAll(async () => {
    calls = [];
    reply = () => undefined;
    h = await createAiHarness({
      cache,
      provider: new MockProvider((req) => {
        calls.push(req);
        return reply(req);
      }),
    });
  }, 60_000);
  afterAll(async () => {
    await h.close();
  });

  const post = async (path: string, userId: string, body: object) =>
    request(h.app).post(path).set(INTERNAL_AUTH_HEADER, await h.internal(userId)).send(body);

  it('estimates foods, fixes calories to match macros and caches by text', async () => {
    const userId = h.newUserId();
    reply = () => ({
      recognised: true,
      items: [estimateItem({ kcal: 400 }), estimateItem({ name: 'Sambar', isDish: true, servingLabel: '1 bowl (150 g)', servingGrams: 150, kcal: 130, carbsG: 18, proteinG: 6, fatG: 4, fiberG: 4, sugarG: 3 })],
      note: 'Estimates only.',
    });
    calls.length = 0;
    const res = await post(ROUTES.ai.foodEstimate, userId, { text: '2 idli with sambar', slot: 'breakfast' });
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items[0]).toMatchObject({ name: 'Idli', kind: 'food', source: 'ai', kcal: 141 });
    expect(res.body.items[1]).toMatchObject({ name: 'Sambar', kind: 'meal', kcal: 132 });
    expect(calls[0]!.input).toEqual({ description: '2 idli with sambar', meal: 'breakfast' });

    // Same text in a different case is served from the cache without a model call.
    calls.length = 0;
    const again = await post(ROUTES.ai.foodEstimate, h.newUserId(), { text: '2  IDLI with Sambar' });
    expect(again.status).toBe(200);
    expect(again.body.items).toEqual(res.body.items);
    expect(calls).toHaveLength(0);
    expect([...cache.store.keys()].every((k) => !k.includes('idli'))).toBe(true);
  });

  it('returns 422 for text that is not food and 400 for bad input', async () => {
    reply = () => ({ recognised: false, items: [], note: '' });
    expect((await post(ROUTES.ai.foodEstimate, h.newUserId(), { text: 'my car keys' })).status).toBe(422);
    expect((await post(ROUTES.ai.foodEstimate, h.newUserId(), { text: 'x' })).status).toBe(400);
  });

  it('rejects impossible numbers and medical claims after one retry', async () => {
    calls.length = 0;
    reply = () => ({ recognised: true, items: [estimateItem({ servingGrams: 10, carbsG: 30 })], note: 'ok' });
    const res = await post(ROUTES.ai.foodEstimate, h.newUserId(), { text: 'tiny heavy idli' });
    expect(res.status).toBe(502);
    expect(calls).toHaveLength(2);

    reply = () => ({ recognised: true, items: [estimateItem()], note: 'This cures diabetes.' });
    expect((await post(ROUTES.ai.foodEstimate, h.newUserId(), { text: 'magic idli' })).status).toBe(502);
  });

  it('suggests recipes within the slot budget using the profile diet and allergies', async () => {
    const userId = h.newUserId();
    await h.onboard(userId, { diet: 'vegetarian', allergies: ['peanuts'] });
    reply = (req) => {
      const input = req.input as { kcalBudget: number };
      const kcal = Math.round(input.kcalBudget * 0.9);
      return {
        recipes: [
          {
            title: 'Moong dal chilla',
            description: 'Savory lentil pancakes with mint chutney.',
            ingredients: ['1 cup moong dal', 'onion', 'green chilli'],
            steps: ['Soak and grind the dal.', 'Cook thin pancakes on a hot pan.'],
            servingLabel: '3 chillas',
            servingGrams: 250,
            kcal,
            carbsG: Math.round((kcal * 0.5) / 4),
            proteinG: Math.round((kcal * 0.25) / 4),
            fatG: Math.round((kcal * 0.25) / 9),
            fiberG: 8,
            sugarG: 4,
          },
        ],
        note: 'Estimated nutrition.',
      };
    };
    calls.length = 0;
    const res = await post(ROUTES.ai.foodSuggest, userId, { slot: 'breakfast', remainingKcal: 400 });
    expect(res.status).toBe(200);
    expect(res.body.recipes[0]).toMatchObject({ name: 'Moong dal chilla', kind: 'recipe', source: 'ai' });
    expect(res.body.recipes[0].steps).toHaveLength(2);
    expect(calls[0]!.input).toMatchObject({ meal: 'breakfast', kcalBudget: 400, diet: 'vegetarian', allergies: ['peanuts'] });
    expect(JSON.stringify(calls[0]!.input)).not.toContain(userId);

    calls.length = 0;
    const more = await post(ROUTES.ai.foodSuggest, userId, { slot: 'lunch', kind: 'meal', exclude: ['Paneer wrap'] });
    expect(more.status).toBe(200);
    expect(more.body.recipes[0].kind).toBe('meal');
    expect(calls[0]!.input).toMatchObject({ meal: 'lunch', style: 'meal', alreadyShown: ['Paneer wrap'] });
  });

  it('never returns a recipe with a listed allergen or off-diet food', async () => {
    const userId = h.newUserId();
    await h.onboard(userId, { diet: 'vegetarian', allergies: ['peanuts'] });
    const recipe = (title: string, ingredients: string[]) => ({
      recipes: [{ title, description: 'Tasty.', ingredients, steps: ['Mix.', 'Serve.'], servingLabel: '1 bowl', servingGrams: 200, kcal: 300, carbsG: 30, proteinG: 15, fatG: 13, fiberG: 4, sugarG: 3 }],
      note: '',
    });
    reply = () => recipe('Peanut noodles', ['noodles', 'peanut butter']);
    expect((await post(ROUTES.ai.foodSuggest, userId, { slot: 'lunch' })).status).toBe(502);
    reply = () => recipe('Chicken salad', ['chicken breast', 'lettuce']);
    expect((await post(ROUTES.ai.foodSuggest, userId, { slot: 'lunch' })).status).toBe(502);
  });

  it('needs a profile for suggestions and a user for both endpoints', async () => {
    expect((await post(ROUTES.ai.foodSuggest, h.newUserId(), { slot: 'dinner' })).status).toBe(404);
    const anon = await request(h.app).post(ROUTES.ai.foodEstimate).set(INTERNAL_AUTH_HEADER, await h.internal()).send({ text: 'apple' });
    expect(anon.status).toBe(401);
  });
});

describe('food AI with the default mock provider', () => {
  let h: AiHarness;
  beforeAll(async () => {
    h = await createAiHarness();
  }, 60_000);
  afterAll(async () => {
    await h.close();
  });

  it('produces valid estimates and safe suggestions', async () => {
    const userId = h.newUserId();
    await h.onboard(userId, { diet: 'vegan', allergies: ['none'] });
    const token = await h.internal(userId);
    const est = await request(h.app).post(ROUTES.ai.foodEstimate).set(INTERNAL_AUTH_HEADER, token).send({ text: 'poha with peanuts' });
    expect(est.status).toBe(200);
    const sug = await request(h.app).post(ROUTES.ai.foodSuggest).set(INTERNAL_AUTH_HEADER, token).send({ slot: 'breakfast' });
    expect(sug.status).toBe(200);
    expect(sug.body.recipes.map((r: { name: string }) => r.name)).toEqual(['Oat porridge with banana']);
  });

  it('has no food photos when no image provider is set', async () => {
    const token = await h.internal(h.newUserId());
    const res = await request(h.app).get(`${ROUTES.ai.foodPhoto}?name=Masala%20dosa`).set(INTERNAL_AUTH_HEADER, token);
    expect(res.status).toBe(404);
  });
});

describe('food photos', () => {
  let h: AiHarness;
  const queries: string[] = [];
  const imageProvider: ImageProvider = {
    name: 'mock',
    model: 'test',
    async generate(req) {
      queries.push(req.query);
      if (req.query.toLowerCase().includes('unfindable')) throw new ProviderError('invalid_output', 'no image');
      return { data: Buffer.from([0xff, 0xd8, 0xff, 0x01]), mimeType: 'image/jpeg', model: 'test' };
    },
  };
  beforeAll(async () => {
    h = await createAiHarness({ imageProvider });
  }, 60_000);
  afterAll(async () => {
    await h.close();
  });

  const photo = async (name: string) =>
    request(h.app)
      .get(`${ROUTES.ai.foodPhoto}?name=${encodeURIComponent(name)}`)
      .set(INTERNAL_AUTH_HEADER, await h.internal(h.newUserId()))
      .buffer(true);

  it('looks a dish photo up once and shares it across name variants', async () => {
    const first = await photo('Masala dosa');
    expect(first.status).toBe(200);
    expect(first.headers['content-type']).toContain('image/jpeg');
    expect((await photo('masala dosa (1 plate)')).status).toBe(200);
    expect(queries.filter((q) => q.toLowerCase().includes('masala dosa'))).toHaveLength(1);
  });

  it('remembers a miss instead of searching again', async () => {
    expect((await photo('Unfindable stew')).status).toBe(404);
    expect((await photo('Unfindable stew')).status).toBe(404);
    expect(queries.filter((q) => q.toLowerCase().includes('unfindable'))).toHaveLength(1);
    expect((await photo('x')).status).toBe(400);
  });
});
