/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { OnboardingPayloadSchema } from '@fitzen/contracts';
import { toOnboardingPayload } from '@/src/features/onboarding/utils/onboardingPayload';
import type { OnboardingAnswers } from '@/src/types/onboarding';

const answers = (overrides: Partial<OnboardingAnswers> = {}): OnboardingAnswers => ({
  displayName: null,
  fitnessGoal: 'lose_weight',
  gender: 'male',
  birthday: { year: 1995, month: 5, day: 1 },
  heightCm: 175,
  heightUnit: 'CM',
  weightKg: 80,
  targetWeightKg: 72,
  weightUnit: 'KG',
  activityLevel: 'moderate',
  experienceLevel: 'beginner',
  workoutLocation: 'gym',
  workoutFrequency: '3_4_days',
  sessionDurationMin: 45,
  activities: ['weightlifting'],
  diet: 'vegetarian',
  allergies: ['none'],
  allergiesOther: '',
  healthConditions: ['none'],
  injuries: ['none'],
  healthDataConsent: false,
  country: null,
  timezone: null,
  language: null,
  unitSystem: 'metric',
  ...overrides,
});

describe('onboarding payload without the preferences screen', () => {
  it('fills name, country, timezone, and language from defaults', () => {
    const result = toOnboardingPayload(answers());
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.payload.displayName, 'FitZen user');
    assert.match(result.payload.country, /^[A-Z]{2}$/);
    assert.equal(OnboardingPayloadSchema.safeParse(result.payload).success, true);
  });

  it('keeps a saved country, timezone, and language', () => {
    const result = toOnboardingPayload(
      answers({
        displayName: 'Muni Kumar',
        country: 'IN',
        timezone: 'Asia/Kolkata',
        language: 'en',
      }),
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(
      {
        displayName: result.payload.displayName,
        country: result.payload.country,
        timezone: result.payload.timezone,
        language: result.payload.language,
      },
      {
        displayName: 'Muni Kumar',
        country: 'IN',
        timezone: 'Asia/Kolkata',
        language: 'en',
      },
    );
  });
});
