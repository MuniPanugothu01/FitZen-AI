/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveSignedOutRoute } from '@/src/features/auth/utils/launchRoute';
import { isIntroScreen, resumeOnboardingHref } from '@/src/features/onboarding/utils/resumeOnboarding';
import type { OnboardingAnswers } from '@/src/types/onboarding';

const emptyAnswers = (): OnboardingAnswers => ({
  displayName: null,
  fitnessGoal: null,
  gender: null,
  birthday: null,
  heightCm: null,
  heightUnit: 'CM',
  weightKg: null,
  targetWeightKg: null,
  weightUnit: 'KG',
  activityLevel: null,
  experienceLevel: null,
  workoutLocation: null,
  workoutFrequency: null,
  sessionDurationMin: null,
  activities: [],
  diet: null,
  allergies: [],
  allergiesOther: '',
  healthConditions: [],
  injuries: [],
  healthDataConsent: false,
  country: null,
  timezone: null,
  language: null,
  unitSystem: 'metric',
});

const completeAnswers = (): OnboardingAnswers => ({
  ...emptyAnswers(),
  displayName: 'Muni Kumar',
  fitnessGoal: 'lose_weight',
  gender: 'male',
  birthday: { year: 1995, month: 5, day: 1 },
  heightCm: 175,
  weightKg: 80,
  targetWeightKg: 72,
  activityLevel: 'moderate',
  experienceLevel: 'beginner',
  workoutLocation: 'gym',
  workoutFrequency: '3_4_days',
  sessionDurationMin: 45,
  activities: ['weightlifting'],
  diet: 'vegetarian',
  allergies: ['none'],
  healthConditions: ['none'],
  injuries: ['none'],
  healthDataConsent: false,
  country: 'IN',
  timezone: 'Asia/Kolkata',
  language: 'en',
});

describe('app entry flow', () => {
  it('sends a signed-out visitor to the demo screens', () => {
    assert.equal(resolveSignedOutRoute(), '/(onboarding)/welcome');
  });

  it('keeps demo screens public and personal onboarding private', () => {
    assert.equal(isIntroScreen('welcome'), true);
    assert.equal(isIntroScreen('fitness-goal'), false);
    assert.equal(isIntroScreen('all-set'), false);
  });

  it('resumes incomplete onboarding at the first unanswered step', () => {
    assert.equal(resumeOnboardingHref(emptyAnswers()), '/(onboarding)/fitness-goal');
    assert.equal(
      resumeOnboardingHref({ ...emptyAnswers(), fitnessGoal: 'lose_weight' }),
      '/(onboarding)/gender',
    );
  });

  it('opens All Set once every personal answer is present', () => {
    assert.equal(resumeOnboardingHref(completeAnswers()), '/(onboarding)/all-set');
    assert.equal(
      resumeOnboardingHref({ ...completeAnswers(), country: null, timezone: null, language: null }),
      '/(onboarding)/all-set',
    );
  });
});
