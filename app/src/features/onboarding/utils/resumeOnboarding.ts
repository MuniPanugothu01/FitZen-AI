import type { Href } from 'expo-router';
import type { OnboardingAnswers } from '@/src/types/onboarding';
import { checkAge } from '@/src/features/onboarding/utils/onboardingValidation';

export const ONBOARDING_START_ROUTE: Href = '/(onboarding)/fitness-goal';
export const ALL_SET_ROUTE: Href = '/(onboarding)/all-set';

const STEPS: { route: Href; done: (answers: OnboardingAnswers) => boolean }[] = [
  { route: '/(onboarding)/fitness-goal', done: (a) => !!a.fitnessGoal },
  { route: '/(onboarding)/gender', done: (a) => !!a.gender },
  { route: '/(onboarding)/birthday', done: (a) => !!a.birthday && checkAge(a.birthday).status !== 'blocked' },
  { route: '/(onboarding)/height', done: (a) => a.heightCm != null },
  { route: '/(onboarding)/weight', done: (a) => a.weightKg != null },
  { route: '/(onboarding)/target-weight', done: (a) => a.targetWeightKg != null },
  { route: '/(onboarding)/activity-level', done: (a) => !!a.activityLevel },
  { route: '/(onboarding)/experience-level', done: (a) => !!a.experienceLevel },
  { route: '/(onboarding)/workout-location', done: (a) => !!a.workoutLocation },
  { route: '/(onboarding)/workout-frequency', done: (a) => !!a.workoutFrequency },
  { route: '/(onboarding)/session-duration', done: (a) => a.sessionDurationMin != null },
  { route: '/(onboarding)/activities', done: (a) => a.activities.length > 0 },
  { route: '/(onboarding)/diet', done: (a) => !!a.diet },
  { route: '/(onboarding)/allergies', done: (a) => a.allergies.length > 0 },
  {
    route: '/(onboarding)/health-conditions',
    done: (a) => a.healthConditions.length > 0 && a.injuries.length > 0,
  },
];

/** First personal-onboarding screen that still needs an answer. */
export function resumeOnboardingHref(answers: OnboardingAnswers): Href {
  return STEPS.find((step) => !step.done(answers))?.route ?? ALL_SET_ROUTE;
}

export const INTRO_SCREENS = new Set(['welcome', 'journey', 'nutrition', 'workouts']);

export function isIntroScreen(segment: string | undefined) {
  return !!segment && INTRO_SCREENS.has(segment);
}
