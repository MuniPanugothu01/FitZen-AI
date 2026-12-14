import { z } from 'zod';
import { IsoDateTimeSchema } from './common';
import {
  ActivityLevelSchema,
  ActivitySchema,
  AllergySchema,
  DietSchema,
  ExperienceLevelSchema,
  FitnessGoalSchema,
  GenderSchema,
  HealthConditionSchema,
  InjurySchema,
  LanguageSchema,
  OnboardingDraftSchema,
  SessionDurationSchema,
  UnitSystemSchema,
  WorkoutFrequencySchema,
  WorkoutLocationSchema,
} from './onboarding';

export const TARGET_METHOD = 'mifflin_st_jeor' as const;

/**
 * The exact values targets were calculated from. Health conditions are not
 * copied here; only whether they were taken into account.
 */
export const TargetInputsSnapshotSchema = z.object({
  gender: GenderSchema,
  ageYears: z.number().int(),
  heightCm: z.number(),
  weightKg: z.number(),
  activityLevel: ActivityLevelSchema,
  fitnessGoal: FitnessGoalSchema,
  isMinor: z.boolean(),
  healthConditionsConsidered: z.boolean(),
});
export type TargetInputsSnapshot = z.infer<typeof TargetInputsSnapshotSchema>;

export const FitnessTargetsSchema = z.object({
  method: z.literal(TARGET_METHOD),
  methodVersion: z.number().int(),
  calories: z.number().int(),
  proteinG: z.number().int(),
  carbsG: z.number().int(),
  fatG: z.number().int(),
  /** Daily drinking-water target in ml (method v2+). Absent on older targets. */
  waterMl: z.number().int().optional(),
  bmrKcal: z.number().int(),
  tdeeKcal: z.number().int(),
  activityMultiplier: z.number(),
  goalAdjustmentKcal: z.number().int(),
  floorApplied: z.boolean(),
  restrictions: z.array(z.string()),
  assumptions: z.array(z.string()),
  calculatedAt: IsoDateTimeSchema,
  /** Absent on targets stored before Phase 2. */
  inputs: TargetInputsSnapshotSchema.optional(),
});
export type FitnessTargets = z.infer<typeof FitnessTargetsSchema>;

/**
 * Stored profile as returned to its owner. Health lists are empty when the
 * user has withdrawn health-data consent.
 */
export const ProfileSchema = z.object({
  userId: z.string(),
  displayName: z.string(),
  fitnessGoal: FitnessGoalSchema,
  gender: GenderSchema,
  birthDate: z.iso.date(),
  ageYears: z.number().int(),
  isMinor: z.boolean(),
  heightCm: z.number(),
  weightKg: z.number(),
  targetWeightKg: z.number(),
  activityLevel: ActivityLevelSchema,
  experienceLevel: ExperienceLevelSchema,
  workoutLocation: WorkoutLocationSchema,
  workoutFrequency: WorkoutFrequencySchema,
  sessionDurationMin: SessionDurationSchema,
  activities: z.array(ActivitySchema),
  diet: DietSchema,
  allergies: z.array(AllergySchema),
  allergiesOther: z.string().nullable(),
  healthConditions: z.array(HealthConditionSchema),
  injuries: z.array(InjurySchema),
  healthDataConsent: z.boolean(),
  country: z.string(),
  timezone: z.string(),
  language: LanguageSchema,
  unitSystem: UnitSystemSchema,
  onboardingCompletedAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
  version: z.number().int(),
  /** Gateway path of the owner's photo, versioned so caches refresh on change; null when unset. */
  avatarUrl: z.string().nullable().default(null),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const AVATAR_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
/** Decoded size cap. The app sends a 512px JPEG, typically 30-80 KB. */
export const AVATAR_MAX_BYTES = 256 * 1024;
/** JSON body cap for the upload route: base64 of AVATAR_MAX_BYTES plus envelope. */
export const AVATAR_BODY_LIMIT = '384kb';

export const AvatarUploadSchema = z.strictObject({
  mimeType: z.enum(AVATAR_MIME_TYPES),
  data: z
    .string()
    .min(1)
    .max(Math.ceil(AVATAR_MAX_BYTES / 3) * 4)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Must be base64.'),
});
export type AvatarUpload = z.infer<typeof AvatarUploadSchema>;

export function avatarPath(version: number) {
  return `/v1/profile/avatar?v=${version}`;
}

export const ProfileResponseSchema = z.object({
  profile: ProfileSchema,
  targets: FitnessTargetsSchema,
});
export type ProfileResponse = z.infer<typeof ProfileResponseSchema>;

export const OnboardingStatusResponseSchema = z.object({
  completed: z.boolean(),
  completedAt: IsoDateTimeSchema.nullable(),
  hasDraft: z.boolean(),
  draftUpdatedAt: IsoDateTimeSchema.nullable(),
});
export type OnboardingStatusResponse = z.infer<typeof OnboardingStatusResponseSchema>;

export const OnboardingDraftResponseSchema = z.object({
  draft: OnboardingDraftSchema.nullable(),
  updatedAt: IsoDateTimeSchema.nullable(),
});
export type OnboardingDraftResponse = z.infer<typeof OnboardingDraftResponseSchema>;
