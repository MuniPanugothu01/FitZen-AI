import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import {
  CreateLogEntrySchema,
  FoodKindSchema,
  FoodSearchQuerySchema,
  HISTORY_PAGE_SIZE,
  LikeFoodSchema,
  LogDateSchema,
  RECENT_LIMIT,
  type DayLogResponse,
  type FoodItem,
  type FoodKind,
  type FoodSearchResponse,
  type HistoryResponse,
  type LogEntry,
  type Nutrients,
  type SavedFood,
  type SavedFoodListResponse,
} from '@fitzen/contracts';
import { AppError, parseWith, type Logger } from '@fitzen/backend-shared';
import type { FoodSearch } from './foodSearch';
import type { NutritionModels } from './models';

const DAY_MS = 24 * 60 * 60 * 1000;
const OBJECT_ID = /^[a-f0-9]{24}$/;
const FOOD_KEY = /^[a-f0-9]{24}$/;

type EntryDoc = {
  _id: Types.ObjectId;
  date: string;
  slot: LogEntry['slot'];
  servings: number;
  food: FoodItem;
  foodKey: string;
  totals: Nutrients;
  createdAt: Date;
  requestHash: string;
};
type SavedDoc = { key: string; food: FoodItem; liked: boolean; lastUsedAt: Date | null };

const ZERO: Nutrients = { kcal: 0, carbsG: 0, proteinG: 0, fatG: 0, fiberG: 0, sugarG: 0 };
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Same food (source + id, or name for AI/custom foods) at the same serving size. */
export function foodKey(food: FoodItem): string {
  const identity = food.sourceId ?? food.name.trim().toLowerCase();
  return createHash('sha256').update(`${food.source}|${food.kind}|${identity}|${food.servingGrams}`).digest('hex').slice(0, 24);
}

export function scaleNutrients(food: FoodItem, servings: number): Nutrients {
  return {
    kcal: Math.round(food.kcal * servings),
    carbsG: round1(food.carbsG * servings),
    proteinG: round1(food.proteinG * servings),
    fatG: round1(food.fatG * servings),
    fiberG: round1((food.fiberG ?? 0) * servings),
    sugarG: round1((food.sugarG ?? 0) * servings),
  };
}

function sumNutrients(list: Nutrients[]): Nutrients {
  const total = list.reduce(
    (acc, n) => ({
      kcal: acc.kcal + n.kcal,
      carbsG: acc.carbsG + n.carbsG,
      proteinG: acc.proteinG + n.proteinG,
      fatG: acc.fatG + n.fatG,
      fiberG: acc.fiberG + n.fiberG,
      sugarG: acc.sugarG + n.sugarG,
    }),
    ZERO,
  );
  return {
    kcal: total.kcal,
    carbsG: round1(total.carbsG),
    proteinG: round1(total.proteinG),
    fatG: round1(total.fatG),
    fiberG: round1(total.fiberG),
    sugarG: round1(total.sugarG),
  };
}

const encodeCursor = (doc: { createdAt: Date; _id: Types.ObjectId }) =>
  Buffer.from(`${doc.createdAt.toISOString()}|${doc._id.toHexString()}`).toString('base64url');

function decodeCursor(cursor: string) {
  const [at, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  const date = new Date(at ?? '');
  if (Number.isNaN(date.getTime()) || !OBJECT_ID.test(id ?? '')) {
    throw new AppError(400, 'VALIDATION_FAILED', 'Invalid cursor.', [{ path: 'cursor', message: 'Invalid cursor' }]);
  }
  return { at: date, id: new Types.ObjectId(id) };
}

const parseKind = (value: unknown): FoodKind | undefined => (value === undefined ? undefined : parseWith(FoodKindSchema, value));

export function createNutritionService(deps: {
  models: NutritionModels;
  logger: Logger;
  foodSearch: FoodSearch;
  entriesPerDay: number;
  now?: () => Date;
}) {
  const { Entry, SavedFood } = deps.models;
  const now = deps.now ?? (() => new Date());

  const likedKeys = async (userId: string, keys: string[]) =>
    new Set(
      (await SavedFood.find({ userId, key: { $in: keys }, liked: true }, { key: 1 }).lean()).map((s) => s.key as string),
    );

  const toEntries = async (userId: string, docs: EntryDoc[]): Promise<LogEntry[]> => {
    const liked = await likedKeys(userId, [...new Set(docs.map((d) => d.foodKey))]);
    return docs.map((d) => ({
      id: d._id.toHexString(),
      date: d.date,
      slot: d.slot,
      servings: d.servings,
      food: d.food,
      foodKey: d.foodKey,
      totals: d.totals,
      liked: liked.has(d.foodKey),
      loggedAt: d.createdAt.toISOString(),
    }));
  };

  const toSaved = (doc: SavedDoc): SavedFood => ({
    key: doc.key,
    food: doc.food,
    liked: doc.liked,
    lastUsedAt: doc.lastUsedAt ? doc.lastUsedAt.toISOString() : null,
  });

  /** Dates more than a year back or more than a day ahead (timezones) are refused. */
  const checkDate = (date: string) => {
    const at = new Date(`${date}T12:00:00Z`).getTime();
    const t = now().getTime();
    if (at > t + 2 * DAY_MS || at < t - 366 * DAY_MS) {
      throw new AppError(400, 'VALIDATION_FAILED', 'Some fields are invalid.', [
        { path: 'date', message: 'Choose a day within the last year.' },
      ]);
    }
  };

  return {
    async day(userId: string, rawDate: unknown): Promise<DayLogResponse> {
      const date = parseWith(LogDateSchema, rawDate);
      const docs = (await Entry.find({ userId, date }).sort({ createdAt: 1, _id: 1 }).lean()) as EntryDoc[];
      return { date, totals: sumNutrients(docs.map((d) => d.totals)), entries: await toEntries(userId, docs) };
    },

    async addEntry(userId: string, idempotencyKey: string, body: unknown): Promise<{ status: 200 | 201; entry: LogEntry }> {
      const input = parseWith(CreateLogEntrySchema, body);
      checkDate(input.date);
      const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');

      const replay = async () => {
        const existing = (await Entry.findOne({ userId, clientKey: idempotencyKey }).lean()) as EntryDoc | null;
        if (!existing) return null;
        if (existing.requestHash !== requestHash) {
          throw new AppError(422, 'IDEMPOTENCY_KEY_REUSED', 'This request key was already used for a different entry.');
        }
        return { status: 200 as const, entry: (await toEntries(userId, [existing]))[0]! };
      };
      const replayed = await replay();
      if (replayed) return replayed;

      const recent = await Entry.countDocuments({ userId, createdAt: { $gt: new Date(now().getTime() - DAY_MS) } });
      if (recent >= deps.entriesPerDay) {
        throw new AppError(429, 'RATE_LIMITED', 'You’ve logged a lot today. Try again later.');
      }

      const key = foodKey(input.food);
      let created;
      try {
        created = await Entry.create({
          userId,
          date: input.date,
          slot: input.slot,
          servings: input.servings,
          food: input.food,
          foodKey: key,
          kind: input.food.kind,
          totals: scaleNutrients(input.food, input.servings),
          clientKey: idempotencyKey,
          requestHash,
        });
      } catch (err) {
        if ((err as { code?: number }).code === 11000) {
          const concurrent = await replay();
          if (concurrent) return concurrent;
        }
        throw err;
      }
      await SavedFood.updateOne(
        { userId, key },
        { $set: { food: input.food, kind: input.food.kind, lastUsedAt: now() }, $setOnInsert: { liked: false, likedAt: null } },
        { upsert: true },
      );
      deps.logger.info({ userId, slot: input.slot, kind: input.food.kind, source: input.food.source }, 'food logged');
      return { status: 201, entry: (await toEntries(userId, [created.toObject() as EntryDoc]))[0]! };
    },

    async deleteEntry(userId: string, entryId: string) {
      if (!OBJECT_ID.test(entryId)) throw new AppError(404, 'NOT_FOUND', 'Entry not found.');
      const deleted = await Entry.findOneAndDelete({ _id: entryId, userId });
      if (!deleted) throw new AppError(404, 'NOT_FOUND', 'Entry not found.');
    },

    async recent(userId: string, rawKind: unknown): Promise<SavedFoodListResponse> {
      const kind = parseKind(rawKind);
      const docs = (await SavedFood.find({ userId, lastUsedAt: { $ne: null }, ...(kind ? { kind } : {}) })
        .sort({ lastUsedAt: -1 })
        .limit(RECENT_LIMIT)
        .lean()) as SavedDoc[];
      return { foods: docs.map(toSaved) };
    },

    async favorites(userId: string, rawKind: unknown): Promise<SavedFoodListResponse> {
      const kind = parseKind(rawKind);
      const docs = (await SavedFood.find({ userId, liked: true, ...(kind ? { kind } : {}) })
        .sort({ likedAt: -1 })
        .limit(100)
        .lean()) as SavedDoc[];
      return { foods: docs.map(toSaved) };
    },

    async like(userId: string, body: unknown): Promise<SavedFood> {
      const { food } = parseWith(LikeFoodSchema, body);
      const key = foodKey(food);
      const doc = (await SavedFood.findOneAndUpdate(
        { userId, key },
        { $set: { food, kind: food.kind, liked: true, likedAt: now() }, $setOnInsert: { lastUsedAt: null } },
        { upsert: true, returnDocument: 'after', lean: true },
      )) as SavedDoc;
      return toSaved(doc);
    },

    async unlike(userId: string, key: string): Promise<void> {
      if (!FOOD_KEY.test(key)) throw new AppError(404, 'NOT_FOUND', 'Food not found.');
      await SavedFood.updateOne({ userId, key }, { $set: { liked: false, likedAt: null } });
    },

    async history(userId: string, rawKind: unknown, cursor?: string): Promise<HistoryResponse> {
      const kind = parseKind(rawKind);
      const filter: Record<string, unknown> = { userId, ...(kind ? { kind } : {}) };
      if (cursor) {
        const { at, id } = decodeCursor(cursor);
        filter.$or = [{ createdAt: { $lt: at } }, { createdAt: at, _id: { $lt: id } }];
      }
      const docs = (await Entry.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(HISTORY_PAGE_SIZE + 1)
        .lean()) as EntryDoc[];
      const page = docs.slice(0, HISTORY_PAGE_SIZE);
      return {
        entries: await toEntries(userId, page),
        nextCursor: docs.length > HISTORY_PAGE_SIZE ? encodeCursor(page.at(-1)!) : null,
      };
    },

    async searchFoods(rawQuery: unknown): Promise<FoodSearchResponse> {
      const query = parseWith(FoodSearchQuerySchema, rawQuery);
      return { foods: await deps.foodSearch.search(query) };
    },
  };
}

export type NutritionService = ReturnType<typeof createNutritionService>;
