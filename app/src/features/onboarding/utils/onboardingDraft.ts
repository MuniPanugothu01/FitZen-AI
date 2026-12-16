import {
  ONBOARDING_SCHEMA_VERSION,
  OnboardingDraftSchema,
  type OnboardingDraft,
} from '@fitzen/contracts';
import type { OnboardingAnswers } from '@/src/types/onboarding';

const pad = (n: number) => String(n).padStart(2, '0');
const round1 = (n: number | null) => (n == null ? null : Number(n.toFixed(1)));

/**
 * Builds a `PUT /v1/onboarding/draft` body from local answers. Health lists
 * are only included with consent, and any field the contract rejects is
 * dropped rather than blocking the rest of the draft.
 */
export function toOnboardingDraft(answers: OnboardingAnswers, lastStep?: string | null): OnboardingDraft | null {
  const b = answers.birthday;
  const other = answers.allergiesOther.trim().slice(0, 100);
  const candidate: Record<string, unknown> = {
    schemaVersion: ONBOARDING_SCHEMA_VERSION,
    lastStep: lastStep ?? null,
    displayName: answers.displayName?.trim() || null,
    fitnessGoal: answers.fitnessGoal,
    gender: answers.gender,
    birthDate: b ? `${b.year}-${pad(b.month + 1)}-${pad(b.day)}` : null,
    heightCm: round1(answers.heightCm),
    weightKg: round1(answers.weightKg),
    targetWeightKg: round1(answers.targetWeightKg),
    activityLevel: answers.activityLevel,
    experienceLevel: answers.experienceLevel,
    workoutLocation: answers.workoutLocation,
    workoutFrequency: answers.workoutFrequency,
    sessionDurationMin: answers.sessionDurationMin,
    activities: [...new Set(answers.activities)],
    diet: answers.diet,
    allergies: answers.allergies,
    allergiesOther: other.length > 0 ? other : null,
    healthDataConsent: answers.healthDataConsent,
    country: answers.country,
    timezone: answers.timezone,
    language: answers.language,
    unitSystem: answers.unitSystem,
  };
  if (answers.healthDataConsent) {
    candidate.healthConditions = answers.healthConditions;
    candidate.injuries = answers.injuries;
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parsed = OnboardingDraftSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === 'string' && key !== 'schemaVersion') delete candidate[key];
    }
  }
  return null;
}

/** Maps a server draft back into local answer fields. */
export function fromOnboardingDraft(draft: OnboardingDraft): Partial<OnboardingAnswers> {
  const patch: Partial<OnboardingAnswers> = {};
  const assign = <K extends keyof OnboardingAnswers>(key: K, value: OnboardingAnswers[K] | undefined) => {
    if (value !== undefined) patch[key] = value;
  };
  assign('displayName', draft.displayName);
  assign('fitnessGoal', draft.fitnessGoal);
  assign('gender', draft.gender);
  if (draft.birthDate) {
    const [year, month, day] = draft.birthDate.split('-').map(Number);
    patch.birthday = { year, month: month - 1, day };
  }
  assign('heightCm', draft.heightCm);
  assign('weightKg', draft.weightKg);
  assign('targetWeightKg', draft.targetWeightKg);
  assign('activityLevel', draft.activityLevel);
  assign('experienceLevel', draft.experienceLevel);
  assign('workoutLocation', draft.workoutLocation);
  assign('workoutFrequency', draft.workoutFrequency);
  assign('sessionDurationMin', draft.sessionDurationMin);
  assign('activities', draft.activities);
  assign('diet', draft.diet);
  assign('allergies', draft.allergies);
  if (draft.allergiesOther !== undefined) patch.allergiesOther = draft.allergiesOther ?? '';
  assign('healthConditions', draft.healthConditions);
  assign('injuries', draft.injuries);
  assign('healthDataConsent', draft.healthDataConsent);
  assign('country', draft.country);
  assign('timezone', draft.timezone);
  assign('language', draft.language);
  if (draft.unitSystem) {
    patch.unitSystem = draft.unitSystem;
    patch.heightUnit = draft.unitSystem === 'imperial' ? 'FT' : 'CM';
    patch.weightUnit = draft.unitSystem === 'imperial' ? 'LBS' : 'KG';
  }
  return patch;
}

/** True once the user has answered at least one onboarding question. */
export function hasOnboardingProgress(answers: OnboardingAnswers) {
  return (
    answers.fitnessGoal != null ||
    answers.gender != null ||
    answers.birthday != null ||
    answers.heightCm != null ||
    answers.weightKg != null ||
    answers.activities.length > 0 ||
    answers.diet != null
  );
}
