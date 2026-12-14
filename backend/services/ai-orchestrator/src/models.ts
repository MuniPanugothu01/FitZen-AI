import { Schema, type Connection, type InferSchemaType } from 'mongoose';
import { MEAL_SLOTS, PLAN_IMAGE_STATUSES } from '@fitzen/contracts';

export const RUN_STATUSES = ['queued', 'generating', 'ready', 'failed', 'not_eligible', 'superseded'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];
export const ACTIVE_STATUSES: RunStatus[] = ['queued', 'generating'];

/**
 * One plan generation run, keyed by the BullMQ job id so a redelivered job
 * finds its existing run instead of creating a second plan. Plans are stored
 * here as proposals until the Nutrition and Workout services exist (ADR-007).
 */
const planRunSchema = new Schema(
  {
    jobId: { type: String, required: true },
    userId: { type: String, required: true },
    /** Profile version from the job; the context version actually used is `contextProfileVersion`. */
    profileVersion: { type: Number, required: true },
    contextProfileVersion: { type: Number, default: null },
    attempt: { type: Number, required: true },
    reason: { type: String, enum: ['onboarding_completed', 'user_requested', 'plan_refresh'], required: true },
    status: { type: String, enum: RUN_STATUSES, required: true },
    provider: { type: String, enum: ['groq', 'mock', null], default: null },
    model: { type: String, default: null },
    nutrition: { type: Schema.Types.Mixed, default: null },
    workout: { type: Schema.Types.Mixed, default: null },
    notices: { type: [String], default: [] },
    rulesVersion: { type: String, default: null },
    /** Machine-readable failure reason; `message` is the safe user-facing text. */
    errorCode: { type: String, default: null },
    message: { type: String, default: null },
    deliveries: { type: Number, default: 0 },
    usage: {
      inputTokens: { type: Number, default: 0 },
      outputTokens: { type: Number, default: 0 },
    },
    /** Meal photo progress for a ready run (`PLAN_IMAGE_STATUSES`). */
    imageStatus: { type: String, enum: PLAN_IMAGE_STATUSES, default: 'disabled' },
    correlationId: { type: String, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'plan_runs' },
);
planRunSchema.index({ jobId: 1 }, { unique: true });
planRunSchema.index({ userId: 1, createdAt: -1 });

export type PlanRunDoc = InferSchemaType<typeof planRunSchema> & { _id: unknown; createdAt: Date; updatedAt: Date };

/**
 * One generated meal photo, at most one per (run, slot). Images are small
 * 1K JPEGs, so they live in the document; served only to their owner.
 */
const planImageSchema = new Schema(
  {
    runJobId: { type: String, required: true },
    userId: { type: String, required: true },
    slot: { type: String, enum: MEAL_SLOTS, required: true },
    mimeType: { type: String, enum: ['image/jpeg', 'image/png'], required: true },
    data: { type: Buffer, required: true },
    bytes: { type: Number, required: true },
    provider: { type: String, enum: ['gemini', 'tavily', 'mock'], required: true },
    model: { type: String, required: true },
    promptVersion: { type: String, required: true },
  },
  { timestamps: true, collection: 'plan_images' },
);
planImageSchema.index({ runJobId: 1, slot: 1 }, { unique: true });
planImageSchema.index({ userId: 1, createdAt: -1 });

/**
 * Shared photo for a food name (not per user: the name is the only input and
 * no user data is stored). A failed lookup is remembered until `expiresAt`.
 */
const foodPhotoSchema = new Schema(
  {
    key: { type: String, required: true },
    status: { type: String, enum: ['ready', 'missing'], required: true },
    mimeType: { type: String, enum: ['image/jpeg', 'image/png', null], default: null },
    data: { type: Buffer, default: null },
    provider: { type: String, default: null },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'food_photos' },
);
foodPhotoSchema.index({ key: 1 }, { unique: true });
foodPhotoSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export function registerModels(conn: Connection) {
  return {
    PlanRun: conn.model('PlanRun', planRunSchema),
    PlanImage: conn.model('PlanImage', planImageSchema),
    FoodPhoto: conn.model('FoodPhoto', foodPhotoSchema),
  };
}
export type AiModels = ReturnType<typeof registerModels>;
