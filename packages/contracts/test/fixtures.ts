import type { OnboardingPayload } from '../src';

export function validPayload(overrides: Partial<OnboardingPayload> = {}): OnboardingPayload {
  return {
    schemaVersion: 1,
    displayName: 'Asha Rao',
    fitnessGoal: 'lose_weight',
    gender: 'female',
    birthDate: '1995-03-16',
    heightCm: 165,
    weightKg: 70,
    targetWeightKg: 62,
    activityLevel: 'moderate',
    experienceLevel: 'beginner',
    workoutLocation: 'home',
    workoutFrequency: '3_4_days',
    sessionDurationMin: 30,
    activities: ['running', 'yoga'],
    diet: 'eggetarian',
    allergies: ['peanuts'],
    allergiesOther: null,
    healthConditions: ['none'],
    injuries: ['none'],
    healthDataConsent: false,
    country: 'IN',
    timezone: 'Asia/Kolkata',
    language: 'en',
    unitSystem: 'metric',
    ...overrides,
  };
}
