import type { BirthdayValue, FitnessGoalId } from '@/src/types/onboarding';

export const MIN_AGE = 13;
export const ADULT_AGE = 18;
export const MAX_AGE = 100;
const KEEP_FIT_RANGE_KG = 5;
const BUILD_MUSCLE_MAX_LOSS_KG = 5;

export function getAgeYears(birthday: BirthdayValue, now = new Date()) {
  let age = now.getFullYear() - birthday.year;
  const beforeBirthday =
    now.getMonth() < birthday.month ||
    (now.getMonth() === birthday.month && now.getDate() < birthday.day);
  if (beforeBirthday) age -= 1;
  return age;
}

export type AgeCheck =
  | { status: 'blocked'; message: string }
  | { status: 'minor'; message: string }
  | { status: 'ok' };

export function checkAge(birthday: BirthdayValue, now = new Date()): AgeCheck {
  const age = getAgeYears(birthday, now);
  if (age < MIN_AGE) {
    return {
      status: 'blocked',
      message: `You must be at least ${MIN_AGE} years old to use FitZen AI.`,
    };
  }
  if (age > MAX_AGE) {
    return { status: 'blocked', message: 'Please check your birth year.' };
  }
  if (age < ADULT_AGE) {
    return {
      status: 'minor',
      message:
        'You are under 18, so FitZen will use conservative targets and supervised mode. Please involve a parent or guardian.',
    };
  }
  return { status: 'ok' };
}

/** Returns an error message when the target weight contradicts the goal. */
export function checkGoalTarget(
  goal: FitnessGoalId | null,
  weightKg: number | null,
  targetWeightKg: number | null,
): string | null {
  if (!goal || weightKg == null || targetWeightKg == null) return null;
  const diff = targetWeightKg - weightKg;
  switch (goal) {
    case 'lose_weight':
      return diff < 0
        ? null
        : 'To lose weight, your target must be lower than your current weight.';
    case 'gain_weight':
      return diff > 0
        ? null
        : 'To gain weight, your target must be higher than your current weight.';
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
