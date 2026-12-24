import { z } from 'zod';
import { IsoDateTimeSchema } from './common';

/**
 * AI plan generation contracts (Phase 2B). Numbers that matter for safety
 * (calorie budgets, session counts and lengths) are calculated by code and
 * stored next to the model's text; the model never supplies them.
 */

export const MEAL_SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export const MealSlotSchema = z.enum(MEAL_SLOTS);
export type MealSlot = z.infer<typeof MealSlotSchema>;

/** Versioned so stored plans record which rules produced their numbers. */
export const MEAL_SPLIT_VERSION = 'meal-split-v1';
const MEAL_SPLIT: Record<MealSlot, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1 };

/** Per-slot budgets rounded to 10 kcal; dinner absorbs rounding so the sum equals the daily target. */
export function mealBudgets(dailyCalories: number): { slot: MealSlot; kcal: number }[] {
  const round10 = (n: number) => Math.round(n / 10) * 10;
  const breakfast = round10(dailyCalories * MEAL_SPLIT.breakfast);
  const lunch = round10(dailyCalories * MEAL_SPLIT.lunch);
  const snack = round10(dailyCalories * MEAL_SPLIT.snack);
  const dinner = dailyCalories - breakfast - lunch - snack;
  return [
    { slot: 'breakfast', kcal: breakfast },
    { slot: 'lunch', kcal: lunch },
    { slot: 'dinner', kcal: dinner },
    { slot: 'snack', kcal: snack },
  ];
}

export const WORKOUT_FOCUS = ['strength', 'cardio', 'mobility', 'mixed', 'recovery'] as const;

/** Structured output requested from the nutrition agent. Strict-mode friendly: every field required. */
export const NutritionAgentOutputSchema = z.strictObject({
  summary: z.string().min(1).max(300),
  meals: z
    .array(
      z.strictObject({
        slot: MealSlotSchema,
        title: z.string().min(1).max(80),
        description: z.string().min(1).max(240),
        keyIngredients: z.array(z.string().min(1).max(40)).min(1).max(8),
      }),
    )
    .length(4),
  tips: z.array(z.string().min(1).max(160)).max(3),
});
export type NutritionAgentOutput = z.infer<typeof NutritionAgentOutputSchema>;

/** Structured output requested from the workout agent. */
export const WorkoutAgentOutputSchema = z.strictObject({
  summary: z.string().min(1).max(300),
  sessions: z
    .array(
      z.strictObject({
        day: z.number().int().min(1).max(7),
        title: z.string().min(1).max(60),
        focus: z.enum(WORKOUT_FOCUS),
        exercises: z
          .array(z.strictObject({ name: z.string().min(1).max(60), prescription: z.string().min(1).max(60) }))
          .min(2)
          .max(8),
        notes: z.string().max(200),
      }),
    )
    .min(1)
    .max(7),
  safetyNotes: z.array(z.string().min(1).max(160)).max(3),
});
export type WorkoutAgentOutput = z.infer<typeof WorkoutAgentOutputSchema>;

export const NutritionPlanSchema = NutritionAgentOutputSchema.extend({
  /** Per-slot calorie budgets from the deterministic split (never from the model). */
  mealBudgets: z.array(z.object({ slot: MealSlotSchema, kcal: z.number().int() })),
  dailyCalories: z.number().int(),
  /** Daily water target copied from profile targets (never from the model). */
  waterMl: z.number().int().optional(),
  splitVersion: z.string(),
});
export type NutritionPlan = z.infer<typeof NutritionPlanSchema>;

export const WorkoutPlanSchema = WorkoutAgentOutputSchema.extend({
  sessionsPerWeek: z.number().int(),
  sessionDurationMin: z.number().int(),
});
export type WorkoutPlan = z.infer<typeof WorkoutPlanSchema>;

export const PLAN_STATUSES = [
  'none',
  'queued',
  'generating',
  'ready',
  'failed',
  'not_eligible',
  'unavailable',
] as const;
export const PlanStatusSchema = z.enum(PLAN_STATUSES);
export type PlanStatus = z.infer<typeof PlanStatusSchema>;

/**
 * Food photos for the plan's meals, generated after the plan text is ready.
 * `disabled` = no image provider configured (the app keeps its default photos).
 */
export const PLAN_IMAGE_STATUSES = ['disabled', 'pending', 'ready', 'partial', 'failed'] as const;
export const PlanImageStatusSchema = z.enum(PLAN_IMAGE_STATUSES);
export type PlanImageStatus = z.infer<typeof PlanImageStatusSchema>;

export const MealImageSchema = z.object({
  slot: MealSlotSchema,
  /** Gateway path; requires the caller's access token. Immutable, so safe to cache. */
  url: z.string(),
});
export type MealImage = z.infer<typeof MealImageSchema>;

export const planImagePath = (imageId: string) => `/v1/ai/plan/images/${imageId}`;

/** `GET /v1/ai/plan` — the caller's latest plan run. */
export const PlanStatusResponseSchema = z.object({
  status: PlanStatusSchema,
  profileVersion: z.number().int().nullable(),
  updatedAt: IsoDateTimeSchema.nullable(),
  /** `mock` plans are development fixtures, not AI output; the app labels them. */
  provider: z.enum(['groq', 'mock']).nullable(),
  /** Safe, user-facing explanation for failed / not_eligible / unavailable. */
  message: z.string().nullable(),
  plan: z
    .object({
      nutrition: NutritionPlanSchema.nullable(),
      workout: WorkoutPlanSchema.nullable(),
      notices: z.array(z.string()),
      imageStatus: PlanImageStatusSchema,
      mealImages: z.array(MealImageSchema),
    })
    .nullable(),
  canRegenerate: z.boolean(),
});
export type PlanStatusResponse = z.infer<typeof PlanStatusResponseSchema>;

/** BullMQ payload (backend only). Identifiers only: no profile or health data. */
export const PlanGenerationJobSchema = z.strictObject({
  userId: z.string().regex(/^[a-f0-9]{24}$/),
  profileVersion: z.number().int().min(1),
  /** `plan_refresh`: automatic replacement of a plan made by an older provider or whose photos failed. */
  reason: z.enum(['onboarding_completed', 'user_requested', 'plan_refresh']),
  /**
   * Per-user request sequence: 0 for the onboarding plan, then +1 for each
   * regeneration. A job is superseded when a run with a higher value exists.
   */
  attempt: z.number().int().min(0).max(10_000),
  correlationId: z.string().max(100).optional(),
});
export type PlanGenerationJob = z.infer<typeof PlanGenerationJobSchema>;

export const AI_PLAN_QUEUE = 'ai-plan';
export const PLAN_JOB_NAME = 'plan.generate';
export const planJobId = (job: Pick<PlanGenerationJob, 'userId' | 'profileVersion' | 'attempt'>) =>
  `plan-${job.userId}-v${job.profileVersion}-a${job.attempt}`;
/**
 * Retry policy shared by every producer of plan jobs (BullMQ job options).
 * Provider calls are slow and cost money: few attempts, long jittered backoff
 * (about 15s, 30s ±50%). Exhausted jobs stay in the failed set for 7 days.
 */
export const PLAN_JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 15_000, jitter: 0.5 },
} as const;

/** Generates meal photos for a ready plan run. Identifiers only. */
export const PlanImagesJobSchema = z.strictObject({
  userId: z.string().regex(/^[a-f0-9]{24}$/),
  /** `planJobId` of the run whose meals are illustrated. */
  runJobId: z.string().regex(/^plan-[a-f0-9]{24}-v\d+-a\d+$/),
  correlationId: z.string().max(100).optional(),
});
export type PlanImagesJob = z.infer<typeof PlanImagesJobSchema>;

export const PLAN_IMAGES_JOB_NAME = 'plan.images';
export const planImagesJobId = (job: Pick<PlanImagesJob, 'runJobId'>) => `images-${job.runJobId}`;
/** Image calls are slower and pricier than text: fewer, longer-spaced retries. */
export const PLAN_IMAGES_JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 30_000, jitter: 0.5 },
} as const;

/**
 * Minimal per-workflow user context served by profile-service to the
 * orchestrator only. Health details appear as coarse flags and only with consent.
 */
export const AI_CONTEXT_PURPOSES = ['plan_generation', 'meal_suggestion'] as const;
export const AiContextPurposeSchema = z.enum(AI_CONTEXT_PURPOSES);
export type AiContextPurpose = z.infer<typeof AiContextPurposeSchema>;

export const AiUserContextSchema = z.object({
  userId: z.string(),
  /** Profile version the context was built from; used to detect stale jobs. */
  profileVersion: z.number().int(),
  contextVersion: z.literal(1),
  purpose: AiContextPurposeSchema,
  isMinor: z.boolean(),
  ageBand: z.enum(['13-17', '18-29', '30-44', '45-59', '60+']),
  fitnessGoal: z.string(),
  experienceLevel: z.string(),
  workoutLocation: z.string(),
  workoutFrequency: z.string(),
  sessionDurationMin: z.number().int(),
  activities: z.array(z.string()),
  diet: z.string(),
  allergies: z.array(z.string()),
  /** Free-text allergy note is withheld from the model; only its presence is shared. */
  hasOtherAllergies: z.boolean(),
  injuries: z.array(z.string()),
  /** Coarse flags only, present when the user consented to share health data. */
  healthFlags: z.array(z.enum(['pregnancy', 'eating_disorder_history', 'cardiometabolic'])),
  language: z.string(),
  unitSystem: z.enum(['metric', 'imperial']),
  targets: z.object({
    calories: z.number().int(),
    proteinG: z.number().int(),
    carbsG: z.number().int(),
    fatG: z.number().int(),
    waterMl: z.number().int().optional(),
    restrictions: z.array(z.string()),
  }),
});
export type AiUserContext = z.infer<typeof AiUserContextSchema>;

export const HELP_INTENTS = ['app_help', 'nutrition', 'workout', 'emergency', 'other'] as const;
export const HelpIntentSchema = z.enum(HELP_INTENTS);
export type HelpIntent = z.infer<typeof HelpIntentSchema>;

const HelpTurnSchema = z.strictObject({
  role: z.enum(['user', 'assistant']),
  text: z.string().trim().min(1).max(400),
});

/** `POST /v1/ai/help/chat` — one help turn. History is the recent visible transcript only. */
export const HelpChatRequestSchema = z.strictObject({
  message: z.string().trim().min(1).max(400),
  history: z.array(HelpTurnSchema).max(6).default([]),
});
export type HelpChatRequest = z.infer<typeof HelpChatRequestSchema>;

export const HelpChatResponseSchema = z.object({
  reply: z.string().min(1).max(1200),
  intent: HelpIntentSchema,
});
export type HelpChatResponse = z.infer<typeof HelpChatResponseSchema>;
