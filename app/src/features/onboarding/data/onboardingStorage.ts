import AsyncStorage from '@react-native-async-storage/async-storage';
import type { OnboardingAnswers } from '@/src/types/onboarding';

const STORAGE_KEY = 'fitzen.onboarding.v1';

export const INITIAL_ANSWERS: OnboardingAnswers = {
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
};

/** Local draft; `ownerUserId` is null for answers given before sign-in. */
export type StoredOnboardingDraft = {
  ownerUserId: string | null;
  answers: OnboardingAnswers;
};

const EMPTY_DRAFT: StoredOnboardingDraft = { ownerUserId: null, answers: INITIAL_ANSWERS };

function normalizeAnswers(raw: Partial<OnboardingAnswers>): OnboardingAnswers {
  // Pre-alignment builds stored the diet id `everything`.
  if ((raw.diet as string | null | undefined) === 'everything') {
    raw.diet = 'non_vegetarian';
  }
  return { ...INITIAL_ANSWERS, ...raw };
}

export async function loadOnboardingDraft(): Promise<StoredOnboardingDraft> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_DRAFT;
    const parsed = JSON.parse(raw) as Partial<StoredOnboardingDraft> & Partial<OnboardingAnswers>;
    if (parsed && typeof parsed === 'object' && 'answers' in parsed && parsed.answers) {
      return {
        ownerUserId: typeof parsed.ownerUserId === 'string' ? parsed.ownerUserId : null,
        answers: normalizeAnswers(parsed.answers),
      };
    }
    // Earlier builds stored the answers object directly, without an owner.
    return { ownerUserId: null, answers: normalizeAnswers(parsed as Partial<OnboardingAnswers>) };
  } catch {
    return EMPTY_DRAFT;
  }
}

export async function saveOnboardingDraft(draft: StoredOnboardingDraft) {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Persistence is best effort; the in-memory state stays authoritative.
  }
}

export async function clearOnboardingAnswers() {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
