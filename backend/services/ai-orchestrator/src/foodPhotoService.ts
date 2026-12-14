import { createHash } from 'node:crypto';
import { z } from 'zod';
import { AppError, parseWith, type Logger } from '@fitzen/backend-shared';
import type { ImageBudget } from './budget';
import { mealImagePrompt, mealSearchQuery } from './images/prompt';
import type { ImageProvider } from './images/types';
import type { AiModels } from './models';
import { ProviderError } from './providers/types';

const MISSING_TTL_MS = 24 * 60 * 60 * 1000;
const NameSchema = z.string().trim().min(2).max(80);

/** "Idli (2 pcs)", "idli" and " IDLI " share one photo. */
export function foodPhotoKey(name: string): string {
  const normalized = name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^\p{L}\p{N}\s&'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return createHash('sha256').update(normalized).digest('hex').slice(0, 32);
}

const notFound = () => new AppError(404, 'NOT_FOUND', 'No photo for this food yet.');

/**
 * Photos for foods without one (AI estimates, plan meals, custom foods). The
 * photo is searched once per food name and shared by everyone; only the name
 * is sent to the image provider.
 */
export function createFoodPhotoService(deps: {
  models: AiModels;
  provider: ImageProvider | null;
  budget: ImageBudget;
  logger: Logger;
  now?: () => Date;
}) {
  const { FoodPhoto } = deps.models;
  const now = deps.now ?? (() => new Date());
  const inflight = new Map<string, Promise<{ data: Buffer; mimeType: string } | null>>();

  async function fetchAndStore(key: string, name: string, userId: string, requestId: string) {
    const provider = deps.provider!;
    try {
      await deps.budget.reserve(userId);
    } catch (err) {
      if (err instanceof ProviderError) return null; // Budget or rate cap: try again later, nothing remembered.
      throw err;
    }
    try {
      const meal = { title: name, description: name, keyIngredients: [] };
      const image = await provider.generate({ prompt: mealImagePrompt(meal), query: mealSearchQuery(meal), requestId });
      await FoodPhoto.updateOne(
        { key },
        { $set: { status: 'ready', data: image.data, mimeType: image.mimeType, provider: provider.name, expiresAt: null } },
        { upsert: true },
      );
      return { data: image.data, mimeType: image.mimeType };
    } catch (err) {
      const kind = err instanceof ProviderError ? err.kind : 'error';
      deps.logger.info({ requestId, kind }, 'food photo not found');
      if (kind !== 'rate_limited' && kind !== 'budget_exceeded') {
        await FoodPhoto.updateOne(
          { key, status: { $ne: 'ready' } },
          { $set: { status: 'missing', expiresAt: new Date(now().getTime() + MISSING_TTL_MS) } },
          { upsert: true },
        ).catch(() => {});
      }
      return null;
    }
  }

  return {
    async get(userId: string, rawName: unknown, requestId: string) {
      const name = parseWith(NameSchema, rawName);
      const key = foodPhotoKey(name);
      // Not lean: hydration casts the stored binary to a Buffer.
      const stored = await FoodPhoto.findOne({ key }).select({ status: 1, data: 1, mimeType: 1 });
      if (stored?.status === 'ready' && stored.data) return { data: Buffer.from(stored.data), mimeType: stored.mimeType! };
      if (stored?.status === 'missing' || !deps.provider) throw notFound();

      let pending = inflight.get(key);
      if (!pending) {
        pending = fetchAndStore(key, name, userId, requestId).finally(() => inflight.delete(key));
        inflight.set(key, pending);
      }
      const photo = await pending;
      if (!photo) throw notFound();
      return photo;
    },
  };
}

export type FoodPhotoService = ReturnType<typeof createFoodPhotoService>;
