import { createHash } from 'node:crypto';
import { FoodItemSchema, type FoodItem } from '@fitzen/contracts';
import type { Cache, Logger } from '@fitzen/backend-shared';

export interface FoodSearch {
  search(query: string): Promise<FoodItem[]>;
}

export const NO_FOOD_SEARCH: FoodSearch = { search: async () => [] };

type OffHit = {
  code?: string;
  product_name?: string;
  brands?: string | string[];
  serving_size?: string;
  serving_quantity?: number | string;
  image_front_small_url?: string;
  nutriments?: Record<string, number | string | undefined>;
};

const FIELDS = 'code,product_name,brands,serving_size,serving_quantity,image_front_small_url,nutriments';
const RESULT_LIMIT = 15;
const CACHE_TTL_S = 7 * 24 * 60 * 60;

const num = (value: unknown): number | null => {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
};
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Maps one Open Food Facts product to a FoodItem for one serving; null when key data is missing. */
export function offHitToFood(hit: OffHit): FoodItem | null {
  const n = hit.nutriments ?? {};
  const kcal100 = num(n['energy-kcal_100g']);
  const name = hit.product_name?.trim();
  if (!name || kcal100 === null || kcal100 > 950) return null;
  const quantity = num(hit.serving_quantity);
  const servingGrams = quantity && quantity >= 5 && quantity <= 1_500 ? Math.round(quantity) : 100;
  const factor = servingGrams / 100;
  const per = (key: string) => {
    const value = num(n[key]);
    return value === null ? null : round1(value * factor);
  };
  const brandRaw = Array.isArray(hit.brands) ? hit.brands[0] : hit.brands?.split(',')[0];
  const brand = brandRaw?.replace(/^[a-z]{2}:/, '').trim() || null;
  const label = servingGrams === 100 || !hit.serving_size ? '100 g' : hit.serving_size.trim();
  const parsed = FoodItemSchema.safeParse({
    name: name.slice(0, 80),
    kind: 'food',
    source: 'off',
    sourceId: hit.code?.slice(0, 64) ?? null,
    brand: brand?.slice(0, 60) ?? null,
    servingLabel: label.slice(0, 60),
    servingGrams,
    kcal: Math.round(kcal100 * factor),
    carbsG: per('carbohydrates_100g') ?? 0,
    proteinG: per('proteins_100g') ?? 0,
    fatG: per('fat_100g') ?? 0,
    fiberG: per('fiber_100g'),
    sugarG: per('sugars_100g'),
    imageUrl: hit.image_front_small_url?.startsWith('https://') ? hit.image_front_small_url : null,
  });
  return parsed.success ? parsed.data : null;
}

/**
 * Open Food Facts search with a shared cache and a local per-minute cap
 * (upstream bans IPs above 10 searches/min). Over the cap or on any upstream
 * failure it returns no results; the app still offers the AI estimate.
 */
export function createOffFoodSearch(options: {
  baseUrl: string;
  userAgent: string;
  timeoutMs: number;
  perMinute: number;
  cache: Cache;
  logger: Logger;
  fetchImpl?: typeof fetch;
  now?: () => number;
}): FoodSearch {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;
  let calls: number[] = [];

  return {
    async search(query) {
      const normalized = query.trim().toLowerCase().replace(/\s+/g, ' ');
      const key = `off-search:v1:${createHash('sha256').update(normalized).digest('hex')}`;
      const cached = await options.cache.get<FoodItem[]>(key);
      if (cached) return cached;

      const t = now();
      calls = calls.filter((at) => t - at < 60_000);
      if (calls.length >= options.perMinute) {
        options.logger.warn({ perMinute: options.perMinute }, 'food search throttled');
        return [];
      }
      calls.push(t);

      try {
        const url = `${options.baseUrl}/search?q=${encodeURIComponent(normalized)}&page_size=30&fields=${FIELDS}`;
        const response = await fetchImpl(url, {
          headers: { 'user-agent': options.userAgent, accept: 'application/json' },
          signal: AbortSignal.timeout(options.timeoutMs),
        });
        if (!response.ok) {
          options.logger.warn({ status: response.status }, 'food search upstream error');
          return [];
        }
        const payload = (await response.json()) as { hits?: OffHit[] };
        const seen = new Set<string>();
        const foods: FoodItem[] = [];
        for (const hit of payload.hits ?? []) {
          const food = offHitToFood(hit);
          if (!food) continue;
          const dedupe = `${food.name.toLowerCase()}|${food.brand?.toLowerCase() ?? ''}`;
          if (seen.has(dedupe)) continue;
          seen.add(dedupe);
          foods.push(food);
          if (foods.length >= RESULT_LIMIT) break;
        }
        await options.cache.set(key, foods, CACHE_TTL_S);
        return foods;
      } catch (err) {
        options.logger.warn({ reason: (err as Error).name }, 'food search unavailable');
        return [];
      }
    },
  };
}
