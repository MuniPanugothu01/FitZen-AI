import { z } from 'zod';

/**
 * Onboarding contract v1. Enum values are the single source of truth for the
 * app (`app/src/types/onboarding.ts`) and the profile service.
 * See docs/architecture/07-api-contracts.md §5.
 */
export const ONBOARDING_SCHEMA_VERSION = 1 as const;

export const FITNESS_GOALS = ['lose_weight', 'gain_weight', 'build_muscle', 'keep_fit'] as const;
export const GENDERS = ['male', 'female', 'not_defined'] as const;
export const UNIT_SYSTEMS = ['metric', 'imperial'] as const;
export const DIETS = ['non_vegetarian', 'eggetarian', 'vegetarian', 'vegan', 'pescetarian'] as const;
export const ACTIVITIES = [
  'running',
  'walking',
  'cycling',
  'weightlifting',
  'yoga',
  'pilates',
  'hiit',
  'swimming',
  'boot_camp',
  'home_workouts',
  'dance',
  'community_workouts',
  'other',
] as const;
export const WORKOUT_FREQUENCIES = ['1_2_days', '3_4_days', '5_6_days', 'every_day'] as const;
export const ACTIVITY_LEVELS = ['sedentary', 'light', 'moderate', 'active', 'very_active'] as const;
export const EXPERIENCE_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export const WORKOUT_LOCATIONS = ['home', 'gym', 'outdoor', 'mixed'] as const;
export const SESSION_DURATIONS = [15, 30, 45, 60, 90] as const;
export const ALLERGIES = [
  'peanuts',
  'tree_nuts',
  'dairy',
  'eggs',
  'gluten',
  'soy',
  'fish',
  'shellfish',
  'sesame',
  'none',
] as const;
export const HEALTH_CONDITIONS = [
  'diabetes',
  'hypertension',
  'heart_condition',
  'thyroid',
  'pcos',
  'pregnancy',
  'eating_disorder_history',
  'none',
] as const;
export const INJURIES = ['knee', 'back', 'shoulder', 'ankle', 'wrist', 'hip', 'neck', 'none'] as const;
export const LANGUAGES = ['en', 'hi', 'ta', 'te', 'kn', 'ml', 'mr', 'bn', 'es', 'fr', 'de', 'ar'] as const;

export const FitnessGoalSchema = z.enum(FITNESS_GOALS);
export const GenderSchema = z.enum(GENDERS);
export const UnitSystemSchema = z.enum(UNIT_SYSTEMS);
export const DietSchema = z.enum(DIETS);
export const ActivitySchema = z.enum(ACTIVITIES);
export const WorkoutFrequencySchema = z.enum(WORKOUT_FREQUENCIES);
export const ActivityLevelSchema = z.enum(ACTIVITY_LEVELS);
export const ExperienceLevelSchema = z.enum(EXPERIENCE_LEVELS);
export const WorkoutLocationSchema = z.enum(WORKOUT_LOCATIONS);
export const SessionDurationSchema = z.union([
  z.literal(15),
  z.literal(30),
  z.literal(45),
  z.literal(60),
  z.literal(90),
]);
export const AllergySchema = z.enum(ALLERGIES);
export const HealthConditionSchema = z.enum(HEALTH_CONDITIONS);
export const InjurySchema = z.enum(INJURIES);
export const LanguageSchema = z.enum(LANGUAGES);

export type FitnessGoal = z.infer<typeof FitnessGoalSchema>;
export type Gender = z.infer<typeof GenderSchema>;
export type UnitSystem = z.infer<typeof UnitSystemSchema>;
export type Diet = z.infer<typeof DietSchema>;
export type Activity = z.infer<typeof ActivitySchema>;
export type WorkoutFrequency = z.infer<typeof WorkoutFrequencySchema>;
export type ActivityLevel = z.infer<typeof ActivityLevelSchema>;
export type ExperienceLevel = z.infer<typeof ExperienceLevelSchema>;
export type WorkoutLocation = z.infer<typeof WorkoutLocationSchema>;
export type SessionDuration = z.infer<typeof SessionDurationSchema>;
export type Allergy = z.infer<typeof AllergySchema>;
export type HealthCondition = z.infer<typeof HealthConditionSchema>;
export type Injury = z.infer<typeof InjurySchema>;
export type Language = z.infer<typeof LanguageSchema>;

export const MIN_AGE_YEARS = 13;
export const ADULT_AGE_YEARS = 18;
export const MAX_AGE_YEARS = 100;
export const KEEP_FIT_RANGE_KG = 5;
export const BUILD_MUSCLE_MAX_LOSS_KG = 5;

/** IANA-like shape only; the profile service additionally checks it with Intl. */
const TIMEZONE_PATTERN = /^(UTC|[A-Za-z_]+(\/[A-Za-z0-9_+-]+){1,2})$/;

const unique = <T>(list: readonly T[]) => new Set(list).size === list.length;

const BirthDateSchema = z.iso.date();
const HeightCmSchema = z.number().finite().min(100).max(250);
const WeightKgSchema = z.number().finite().min(30).max(300);
const DisplayNameSchema = z.string().trim().min(1).max(60);
const CountrySchema = z.string().regex(/^[A-Z]{2}$/, 'Use an ISO 3166-1 alpha-2 code');
const TimezoneSchema = z.string().max(64).regex(TIMEZONE_PATTERN, 'Invalid timezone');
const AllergiesOtherSchema = z.string().trim().max(100).nullable();

const uniqueArray = <T extends z.ZodType>(item: T, min: number, max: number) =>
  z
    .array(item)
    .min(min)
    .max(max)
    .refine((list) => unique(list), 'Values must be unique');

/** Returns a message when the target weight contradicts the goal, else null. */
export function goalTargetViolation(
  goal: FitnessGoal | null | undefined,
  weightKg: number | null | undefined,
  targetWeightKg: number | null | undefined,
): string | null {
  if (!goal || weightKg == null || targetWeightKg == null) return null;
  const diff = targetWeightKg - weightKg;
  switch (goal) {
    case 'lose_weight':
      return diff < 0 ? null : 'To lose weight, your target must be lower than your current weight.';
    case 'gain_weight':
      return diff > 0 ? null : 'To gain weight, your target must be higher than your current weight.';
    case 'keep_fit':
      return Math.abs(diff) <= KEEP_FIT_RANGE_KG
        ? null
        : `To keep fit, your target should stay within ${KEEP_FIT_RANGE_KG} kg of your current weight.`;
    case 'build_muscle':
      return diff >= -BUILD_MUSCLE_MAX_LOSS_KG
        ? null
        : `To build muscle, your target should not be more than ${BUILD_MUSCLE_MAX_LOSS_KG} kg below your current weight.`;
  }
}

/** Whole years between an ISO `YYYY-MM-DD` birth date and `now` (UTC calendar). */
export function ageInYears(birthDate: string, now: Date = new Date()): number {
  const [year, month, day] = birthDate.split('-').map(Number);
  let age = now.getUTCFullYear() - year;
  const m = now.getUTCMonth() + 1;
  if (m < month || (m === month && now.getUTCDate() < day)) age -= 1;
  return age;
}

export const hasSharedHealthItems = (conditions: readonly string[], injuries: readonly string[]) =>
  conditions.some((c) => c !== 'none') || injuries.some((i) => i !== 'none');

type CrossFieldInput = {
  fitnessGoal?: FitnessGoal | null;
  weightKg?: number | null;
  targetWeightKg?: number | null;
  allergies?: readonly Allergy[] | null;
  allergiesOther?: string | null;
  healthConditions?: readonly HealthCondition[] | null;
  injuries?: readonly Injury[] | null;
  healthDataConsent?: boolean | null;
};

/** Rules shared by the full payload and profile updates. */
export function crossFieldIssues(value: CrossFieldInput): { path: string; message: string }[] {
  const issues: { path: string; message: string }[] = [];
  const exclusive = (key: 'allergies' | 'healthConditions' | 'injuries') => {
    const list = value[key];
    if (list && list.includes('none' as never) && list.length > 1) {
      issues.push({ path: key, message: '"none" cannot be combined with other values' });
    }
  };
  exclusive('allergies');
  exclusive('healthConditions');
  exclusive('injuries');

  if (value.allergies?.includes('none') && value.allergiesOther) {
    issues.push({ path: 'allergiesOther', message: 'Remove other allergies when "none" is selected' });
  }

  if (
    value.healthDataConsent !== true &&
    hasSharedHealthItems(value.healthConditions ?? [], value.injuries ?? [])
  ) {
    issues.push({
      path: 'healthDataConsent',
      message: 'Consent is required to store health conditions or injuries',
    });
  }

  const goalMessage = goalTargetViolation(value.fitnessGoal, value.weightKg, value.targetWeightKg);
  if (goalMessage) issues.push({ path: 'targetWeightKg', message: goalMessage });
  return issues;
}

const onboardingShape = {
  displayName: DisplayNameSchema,
  fitnessGoal: FitnessGoalSchema,
  gender: GenderSchema,
  birthDate: BirthDateSchema,
  heightCm: HeightCmSchema,
  weightKg: WeightKgSchema,
  targetWeightKg: WeightKgSchema,
  activityLevel: ActivityLevelSchema,
  experienceLevel: ExperienceLevelSchema,
  workoutLocation: WorkoutLocationSchema,
  workoutFrequency: WorkoutFrequencySchema,
  sessionDurationMin: SessionDurationSchema,
  activities: uniqueArray(ActivitySchema, 1, ACTIVITIES.length),
  diet: DietSchema,
  allergies: uniqueArray(AllergySchema, 1, ALLERGIES.length),
  allergiesOther: AllergiesOtherSchema,
  healthConditions: uniqueArray(HealthConditionSchema, 1, HEALTH_CONDITIONS.length),
  injuries: uniqueArray(InjurySchema, 1, INJURIES.length),
  healthDataConsent: z.boolean(),
  country: CountrySchema,
  timezone: TimezoneSchema,
  language: LanguageSchema,
  unitSystem: UnitSystemSchema,
};

/** `PUT /v1/onboarding` body. Unknown keys are rejected (mass-assignment guard). */
export const OnboardingPayloadSchema = z
  .strictObject({
    schemaVersion: z.literal(ONBOARDING_SCHEMA_VERSION),
    ...onboardingShape,
  })
  .superRefine((value, ctx) => {
    for (const issue of crossFieldIssues(value)) {
      ctx.addIssue({ code: 'custom', path: [issue.path], message: issue.message });
    }
  });
export type OnboardingPayload = z.infer<typeof OnboardingPayloadSchema>;

/** Every field the onboarding flow must collect (used by contract tests). */
export const ONBOARDING_FIELDS = Object.keys(onboardingShape) as (keyof typeof onboardingShape)[];

/**
 * In-progress onboarding saved for resume (`PUT /v1/onboarding/draft`).
 * Every field is optional; health fields are only kept when consent is true.
 */
export const OnboardingDraftSchema = z.strictObject({
  schemaVersion: z.literal(ONBOARDING_SCHEMA_VERSION),
  lastStep: z.string().regex(/^[a-z-]{2,40}$/).nullable().optional(),
  displayName: DisplayNameSchema.nullable().optional(),
  fitnessGoal: FitnessGoalSchema.nullable().optional(),
  gender: GenderSchema.nullable().optional(),
  birthDate: BirthDateSchema.nullable().optional(),
  heightCm: HeightCmSchema.nullable().optional(),
  weightKg: WeightKgSchema.nullable().optional(),
  targetWeightKg: WeightKgSchema.nullable().optional(),
  activityLevel: ActivityLevelSchema.nullable().optional(),
  experienceLevel: ExperienceLevelSchema.nullable().optional(),
  workoutLocation: WorkoutLocationSchema.nullable().optional(),
  workoutFrequency: WorkoutFrequencySchema.nullable().optional(),
  sessionDurationMin: SessionDurationSchema.nullable().optional(),
  activities: uniqueArray(ActivitySchema, 0, ACTIVITIES.length).optional(),
  diet: DietSchema.nullable().optional(),
  allergies: uniqueArray(AllergySchema, 0, ALLERGIES.length).optional(),
  allergiesOther: AllergiesOtherSchema.optional(),
  healthConditions: uniqueArray(HealthConditionSchema, 0, HEALTH_CONDITIONS.length).optional(),
  injuries: uniqueArray(InjurySchema, 0, INJURIES.length).optional(),
  healthDataConsent: z.boolean().optional(),
  country: CountrySchema.nullable().optional(),
  timezone: TimezoneSchema.nullable().optional(),
  language: LanguageSchema.nullable().optional(),
  unitSystem: UnitSystemSchema.optional(),
});
export type OnboardingDraft = z.infer<typeof OnboardingDraftSchema>;

/**
 * `PATCH /v1/profile` body. The merged profile is re-validated against
 * `OnboardingPayloadSchema` rules server-side.
 */
export const ProfileUpdateSchema = z
  .strictObject({
    displayName: DisplayNameSchema.optional(),
    fitnessGoal: FitnessGoalSchema.optional(),
    gender: GenderSchema.optional(),
    birthDate: BirthDateSchema.optional(),
    heightCm: HeightCmSchema.optional(),
    weightKg: WeightKgSchema.optional(),
    targetWeightKg: WeightKgSchema.optional(),
    activityLevel: ActivityLevelSchema.optional(),
    experienceLevel: ExperienceLevelSchema.optional(),
    workoutLocation: WorkoutLocationSchema.optional(),
    workoutFrequency: WorkoutFrequencySchema.optional(),
    sessionDurationMin: SessionDurationSchema.optional(),
    activities: uniqueArray(ActivitySchema, 1, ACTIVITIES.length).optional(),
    diet: DietSchema.optional(),
    allergies: uniqueArray(AllergySchema, 1, ALLERGIES.length).optional(),
    allergiesOther: AllergiesOtherSchema.optional(),
    healthConditions: uniqueArray(HealthConditionSchema, 1, HEALTH_CONDITIONS.length).optional(),
    injuries: uniqueArray(InjurySchema, 1, INJURIES.length).optional(),
    healthDataConsent: z.boolean().optional(),
    country: CountrySchema.optional(),
    timezone: TimezoneSchema.optional(),
    language: LanguageSchema.optional(),
    unitSystem: UnitSystemSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field');
export type ProfileUpdate = z.infer<typeof ProfileUpdateSchema>;
