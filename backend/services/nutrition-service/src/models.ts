import { Schema, type Connection } from 'mongoose';
import { FOOD_KINDS, MEAL_SLOTS } from '@fitzen/contracts';

const nutrientsSchema = new Schema(
  {
    kcal: { type: Number, required: true },
    carbsG: { type: Number, required: true },
    proteinG: { type: Number, required: true },
    fatG: { type: Number, required: true },
    fiberG: { type: Number, required: true },
    sugarG: { type: Number, required: true },
  },
  { _id: false, strict: 'throw' },
);

/** One logged serving. `food` is the validated FoodItem snapshot at logging time. */
const entrySchema = new Schema(
  {
    userId: { type: String, required: true },
    date: { type: String, required: true },
    slot: { type: String, enum: MEAL_SLOTS, required: true },
    servings: { type: Number, required: true },
    food: { type: Schema.Types.Mixed, required: true },
    foodKey: { type: String, required: true },
    kind: { type: String, enum: FOOD_KINDS, required: true },
    totals: { type: nutrientsSchema, required: true },
    /** Client Idempotency-Key, so a retried log returns the first entry. */
    clientKey: { type: String, required: true },
    requestHash: { type: String, required: true },
  },
  { timestamps: true, collection: 'log_entries', strict: 'throw' },
);
entrySchema.index({ userId: 1, date: 1, createdAt: 1 });
entrySchema.index({ userId: 1, createdAt: -1, _id: -1 });
entrySchema.index({ userId: 1, kind: 1, createdAt: -1, _id: -1 });
entrySchema.index({ userId: 1, clientKey: 1 }, { unique: true });

/** Per user and food: liked flag and last time it was logged (drives Liked and Recently). */
const savedFoodSchema = new Schema(
  {
    userId: { type: String, required: true },
    key: { type: String, required: true },
    kind: { type: String, enum: FOOD_KINDS, required: true },
    food: { type: Schema.Types.Mixed, required: true },
    liked: { type: Boolean, required: true, default: false },
    likedAt: { type: Date, default: null },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'saved_foods', strict: 'throw' },
);
savedFoodSchema.index({ userId: 1, key: 1 }, { unique: true });
savedFoodSchema.index({ userId: 1, liked: 1, likedAt: -1 });
savedFoodSchema.index({ userId: 1, lastUsedAt: -1 });

export function registerModels(conn: Connection) {
  return {
    Entry: conn.model('Entry', entrySchema),
    SavedFood: conn.model('SavedFood', savedFoodSchema),
  };
}

export type NutritionModels = ReturnType<typeof registerModels>;
