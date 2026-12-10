import { describe, expect, it } from 'vitest';
import {
  DIETS,
  ONBOARDING_FIELDS,
  OnboardingDraftSchema,
  OnboardingPayloadSchema,
  ProfileUpdateSchema,
  ageInYears,
  goalTargetViolation,
} from '../src';
import { validPayload } from './fixtures';

const issuePaths = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map((i) => i.path.join('.')) ?? [];

describe('OnboardingPayloadSchema v1', () => {
  it('accepts a complete payload', () => {
    expect(OnboardingPayloadSchema.safeParse(validPayload()).success).toBe(true);
  });

  it('lists exactly the 23 agreed onboarding fields', () => {
    expect([...ONBOARDING_FIELDS].sort()).toEqual(
      [
        'activities',
        'activityLevel',
        'allergies',
        'allergiesOther',
        'birthDate',
        'country',
        'diet',
        'displayName',
        'experienceLevel',
        'fitnessGoal',
        'gender',
        'healthConditions',
        'healthDataConsent',
        'heightCm',
        'injuries',
        'language',
        'sessionDurationMin',
        'targetWeightKg',
        'timezone',
        'unitSystem',
        'weightKg',
        'workoutFrequency',
        'workoutLocation',
      ].sort(),
    );
  });

  it.each(ONBOARDING_FIELDS)('rejects a payload missing %s', (field) => {
    const payload: Record<string, unknown> = validPayload();
    delete payload[field];
    const result = OnboardingPayloadSchema.safeParse(payload);
    expect(result.success).toBe(false);
    expect(issuePaths(result)).toContain(field);
  });

  it('keeps the eggetarian and non_vegetarian diet values', () => {
    expect(DIETS).toContain('eggetarian');
    expect(DIETS).toContain('non_vegetarian');
    expect(DIETS).not.toContain('everything');
  });

  it.each([
    ['fitnessGoal', 'get_huge'],
    ['gender', 'robot'],
    ['diet', 'everything'],
    ['activityLevel', 'couch'],
    ['experienceLevel', 'pro'],
    ['workoutLocation', 'moon'],
    ['workoutFrequency', 'twice'],
    ['sessionDurationMin', 20],
    ['language', 'xx'],
    ['unitSystem', 'nautical'],
    ['activities', ['parkour']],
    ['allergies', ['kiwi']],
    ['healthConditions', ['flu']],
    ['injuries', ['toe']],
  ])('rejects invalid enum value for %s', (field, value) => {
    const result = OnboardingPayloadSchema.safeParse({ ...validPayload(), [field]: value });
    expect(result.success).toBe(false);
  });

  it('rejects unknown keys (mass assignment)', () => {
    const result = OnboardingPayloadSchema.safeParse({ ...validPayload(), userId: 'someone-else' });
    expect(result.success).toBe(false);
  });

  it('rejects NoSQL operator objects in place of values', () => {
    const result = OnboardingPayloadSchema.safeParse({
      ...validPayload(),
      displayName: { $gt: '' },
      country: { $ne: null },
    });
    expect(result.success).toBe(false);
  });

  it('enforces goal / target weight consistency', () => {
    expect(
      OnboardingPayloadSchema.safeParse(validPayload({ fitnessGoal: 'lose_weight', targetWeightKg: 75 }))
        .success,
    ).toBe(false);
    expect(
      OnboardingPayloadSchema.safeParse(validPayload({ fitnessGoal: 'gain_weight', targetWeightKg: 65 }))
        .success,
    ).toBe(false);
    expect(
      OnboardingPayloadSchema.safeParse(validPayload({ fitnessGoal: 'keep_fit', targetWeightKg: 80 })).success,
    ).toBe(false);
    expect(
      OnboardingPayloadSchema.safeParse(validPayload({ fitnessGoal: 'build_muscle', targetWeightKg: 60 }))
        .success,
    ).toBe(false);
    expect(goalTargetViolation('gain_weight', 60, 66)).toBeNull();
  });

  it('requires consent to share health conditions or injuries', () => {
    const withoutConsent = OnboardingPayloadSchema.safeParse(
      validPayload({ healthConditions: ['diabetes'], healthDataConsent: false }),
    );
    expect(withoutConsent.success).toBe(false);
    expect(issuePaths(withoutConsent)).toContain('healthDataConsent');
    expect(
      OnboardingPayloadSchema.safeParse(
        validPayload({ injuries: ['knee'], healthDataConsent: true }),
      ).success,
    ).toBe(true);
  });

  it('treats "none" as exclusive', () => {
    expect(
      OnboardingPayloadSchema.safeParse(validPayload({ allergies: ['none', 'dairy'] })).success,
    ).toBe(false);
    expect(
      OnboardingPayloadSchema.safeParse(validPayload({ allergies: ['none'], allergiesOther: 'kiwi' }))
        .success,
    ).toBe(false);
  });

  it('rejects duplicate list values and out-of-range numbers', () => {
    expect(
      OnboardingPayloadSchema.safeParse(validPayload({ activities: ['yoga', 'yoga'] })).success,
    ).toBe(false);
    expect(OnboardingPayloadSchema.safeParse(validPayload({ heightCm: 20 })).success).toBe(false);
    expect(OnboardingPayloadSchema.safeParse(validPayload({ weightKg: 999 })).success).toBe(false);
  });
});

describe('OnboardingDraftSchema', () => {
  it('accepts a partial draft', () => {
    expect(OnboardingDraftSchema.safeParse({ schemaVersion: 1, fitnessGoal: 'keep_fit' }).success).toBe(
      true,
    );
  });
  it('rejects unknown keys', () => {
    expect(OnboardingDraftSchema.safeParse({ schemaVersion: 1, isAdmin: true }).success).toBe(false);
  });
});

describe('ProfileUpdateSchema', () => {
  it('rejects empty and unknown updates', () => {
    expect(ProfileUpdateSchema.safeParse({}).success).toBe(false);
    expect(ProfileUpdateSchema.safeParse({ onboardingCompletedAt: 'x' }).success).toBe(false);
  });
});

describe('ageInYears', () => {
  it('counts whole years', () => {
    const now = new Date('2026-12-10T00:00:00Z');
    expect(ageInYears('2013-12-10', now)).toBe(13);
    expect(ageInYears('2013-12-11', now)).toBe(12);
  });
});
