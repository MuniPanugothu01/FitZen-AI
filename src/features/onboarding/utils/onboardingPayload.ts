import type { Href } from 'expo-router';
import type {
  OnboardingAnswers,
  OnboardingPayload,
} from '@/src/types/onboarding';
import {
  checkAge,
  checkGoalTarget,
} from '@/src/features/onboarding/utils/onboardingValidation';

export type OnboardingIssue = {
  field: keyof OnboardingPayload;
  label: string;
  route: Href;
};

export type OnboardingPayloadResult =
  | { ok: true; payload: OnboardingPayload }
  | { ok: false; issues: OnboardingIssue[] };

const pad = (n: number) => String(n).padStart(2, '0');

const hasRealItems = (list: string[]) => list.some((item) => item !== 'none');

/**
 * Builds the exact `PUT /v1/onboarding` body (docs/architecture/07-api-contracts.md §5).
 */
export function toOnboardingPayload(
  answers: OnboardingAnswers,
): OnboardingPayloadResult {
  const issues: OnboardingIssue[] = [];
  const need = (
    ok: boolean,
    field: keyof OnboardingPayload,
    label: string,
    route: Href,
  ) => {
    if (!ok) issues.push({ field, label, route });
  };

  const name = answers.displayName?.trim() ?? '';
  need(
    name.length > 0 && name.length <= 60,
    'displayName',
    'Name',
    '/(onboarding)/preferences',
  );
  need(
    !!answers.fitnessGoal,
    'fitnessGoal',
    'Fitness goal',
    '/(onboarding)/fitness-goal',
  );
  need(!!answers.gender, 'gender', 'Gender', '/(onboarding)/gender');
  need(
    !!answers.birthday && checkAge(answers.birthday).status !== 'blocked',
    'birthDate',
    'Birthday',
    '/(onboarding)/birthday',
  );
  need(
    answers.heightCm != null &&
      answers.heightCm >= 100 &&
      answers.heightCm <= 250,
    'heightCm',
    'Height',
    '/(onboarding)/height',
  );
  need(
    answers.weightKg != null &&
      answers.weightKg >= 30 &&
      answers.weightKg <= 300,
    'weightKg',
    'Weight',
    '/(onboarding)/weight',
  );
  need(
    answers.targetWeightKg != null &&
      answers.targetWeightKg >= 30 &&
      answers.targetWeightKg <= 300 &&
      checkGoalTarget(
        answers.fitnessGoal,
        answers.weightKg,
        answers.targetWeightKg,
      ) === null,
    'targetWeightKg',
    'Target weight',
    '/(onboarding)/target-weight',
  );
  need(
    !!answers.activityLevel,
    'activityLevel',
    'Activity level',
    '/(onboarding)/activity-level',
  );
  need(
    !!answers.experienceLevel,
    'experienceLevel',
    'Experience level',
    '/(onboarding)/experience-level',
  );
  need(
    !!answers.workoutLocation,
    'workoutLocation',
    'Workout location',
    '/(onboarding)/workout-location',
  );
  need(
    !!answers.workoutFrequency,
    'workoutFrequency',
    'Workout frequency',
    '/(onboarding)/workout-frequency',
  );
  need(
    answers.sessionDurationMin != null,
    'sessionDurationMin',
    'Session duration',
    '/(onboarding)/session-duration',
  );
  need(
    answers.activities.length > 0,
    'activities',
    'Activities',
    '/(onboarding)/activities',
  );
  need(!!answers.diet, 'diet', 'Diet', '/(onboarding)/diet');
  need(
    answers.allergies.length > 0,
    'allergies',
    'Allergies',
    '/(onboarding)/allergies',
  );
  need(
    answers.healthConditions.length > 0,
    'healthConditions',
    'Health conditions',
    '/(onboarding)/health-conditions',
  );
  need(
    answers.injuries.length > 0,
    'injuries',
    'Injuries',
    '/(onboarding)/health-conditions',
  );
  need(
    answers.healthDataConsent ||
      (!hasRealItems(answers.healthConditions) &&
        !hasRealItems(answers.injuries)),
    'healthDataConsent',
    'Health data consent',
    '/(onboarding)/health-conditions',
  );
  need(!!answers.country, 'country', 'Country', '/(onboarding)/preferences');
  need(!!answers.timezone, 'timezone', 'Timezone', '/(onboarding)/preferences');
  need(!!answers.language, 'language', 'Language', '/(onboarding)/preferences');

  if (issues.length > 0) return { ok: false, issues };

  const birthday = answers.birthday!;
  const other = answers.allergiesOther.trim().slice(0, 100);

  return {
    ok: true,
    payload: {
      schemaVersion: 1,
      displayName: name,
      fitnessGoal: answers.fitnessGoal!,
      gender: answers.gender!,
      birthDate: `${birthday.year}-${pad(birthday.month + 1)}-${pad(birthday.day)}`,
      heightCm: Number(answers.heightCm!.toFixed(1)),
      weightKg: Number(answers.weightKg!.toFixed(1)),
      targetWeightKg: Number(answers.targetWeightKg!.toFixed(1)),
      activityLevel: answers.activityLevel!,
      experienceLevel: answers.experienceLevel!,
      workoutLocation: answers.workoutLocation!,
      workoutFrequency: answers.workoutFrequency!,
      sessionDurationMin: answers.sessionDurationMin!,
      activities: [...new Set(answers.activities)],
      diet: answers.diet!,
      allergies: answers.allergies,
      allergiesOther: other.length > 0 ? other : null,
      healthConditions: answers.healthConditions,
      injuries: answers.injuries,
      healthDataConsent: answers.healthDataConsent,
      country: answers.country!,
      timezone: answers.timezone!,
      language: answers.language!,
      unitSystem: answers.unitSystem,
    },
  };
}
