import { randomBytes } from 'node:crypto';
import type { AiUserContext } from '@fitzen/contracts';

export const newUserId = () => randomBytes(12).toString('hex');

export function aiContext(overrides: Partial<AiUserContext> = {}): AiUserContext {
  return {
    userId: newUserId(),
    profileVersion: 1,
    contextVersion: 1,
    purpose: 'plan_generation',
    isMinor: false,
    ageBand: '30-44',
    fitnessGoal: 'lose_weight',
    experienceLevel: 'intermediate',
    workoutLocation: 'gym',
    workoutFrequency: '3_4_days',
    sessionDurationMin: 45,
    activities: ['walking', 'weightlifting'],
    diet: 'non_vegetarian',
    allergies: [],
    hasOtherAllergies: false,
    injuries: [],
    healthFlags: [],
    language: 'en',
    unitSystem: 'metric',
    targets: { calories: 1850, proteinG: 120, carbsG: 200, fatG: 60, restrictions: [] },
    ...overrides,
  };
}
