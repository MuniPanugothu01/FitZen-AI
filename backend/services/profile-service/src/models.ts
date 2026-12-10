import { Schema, type Connection, type InferSchemaType, type Model } from 'mongoose';

/**
 * One profile per auth user id. `healthEnc` holds health conditions and
 * injuries encrypted together; they never appear in plaintext at rest.
 */
const profileSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    displayName: { type: String, required: true },
    fitnessGoal: { type: String, required: true },
    gender: { type: String, required: true },
    birthDate: { type: String, required: true },
    heightCm: { type: Number, required: true },
    weightKg: { type: Number, required: true },
    targetWeightKg: { type: Number, required: true },
    activityLevel: { type: String, required: true },
    experienceLevel: { type: String, required: true },
    workoutLocation: { type: String, required: true },
    workoutFrequency: { type: String, required: true },
    sessionDurationMin: { type: Number, required: true },
    activities: { type: [String], required: true },
    diet: { type: String, required: true },
    allergies: { type: [String], required: true },
    allergiesOther: { type: String, default: null },
    healthEnc: { type: String, required: true },
    healthDataConsent: { type: Boolean, required: true },
    country: { type: String, required: true },
    timezone: { type: String, required: true },
    language: { type: String, required: true },
    unitSystem: { type: String, required: true },
    targets: { type: Schema.Types.Mixed, required: true },
    onboardingCompletedAt: { type: Date, required: true },
    version: { type: Number, required: true, default: 1 },
  },
  { timestamps: true, collection: 'profiles', strict: 'throw', minimize: false },
);

const draftSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    dataEnc: { type: String, required: true },
  },
  { timestamps: true, collection: 'onboarding_drafts', strict: 'throw' },
);
// Abandoned drafts are removed after 90 days without changes.
draftSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

const idempotencySchema = new Schema(
  {
    userId: { type: String, required: true },
    key: { type: String, required: true },
    route: { type: String, required: true },
    requestHash: { type: String, required: true },
    status: { type: String, enum: ['in_progress', 'completed'], required: true },
    responseStatus: { type: Number, default: null },
  },
  { timestamps: true, collection: 'idempotency_keys', strict: 'throw' },
);
idempotencySchema.index({ userId: 1, route: 1, key: 1 }, { unique: true });
idempotencySchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

/** Append-only record of health-data consent decisions. */
const consentEventSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    kind: { type: String, enum: ['health_data'], required: true },
    granted: { type: Boolean, required: true },
    source: { type: String, enum: ['onboarding', 'profile_update'], required: true },
    policyVersion: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'consent_events', strict: 'throw' },
);

export type ProfileDoc = InferSchemaType<typeof profileSchema>;
export type DraftDoc = InferSchemaType<typeof draftSchema>;
export type IdempotencyDoc = InferSchemaType<typeof idempotencySchema>;
export type ConsentEventDoc = InferSchemaType<typeof consentEventSchema>;

export type ProfileModels = {
  Profile: Model<ProfileDoc>;
  Draft: Model<DraftDoc>;
  Idempotency: Model<IdempotencyDoc>;
  ConsentEvent: Model<ConsentEventDoc>;
};

export function registerModels(conn: Connection): ProfileModels {
  return {
    Profile: conn.model('Profile', profileSchema),
    Draft: conn.model('Draft', draftSchema),
    Idempotency: conn.model('Idempotency', idempotencySchema),
    ConsentEvent: conn.model('ConsentEvent', consentEventSchema),
  };
}
