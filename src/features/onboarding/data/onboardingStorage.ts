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

export async function loadOnboardingAnswers(): Promise<OnboardingAnswers> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ANSWERS;
    const parsed = JSON.parse(raw) as Partial<OnboardingAnswers>;
    // Pre-alignment builds stored the diet id `everything`.
    if ((parsed.diet as string | null | undefined) === 'everything') {
      parsed.diet = 'non_vegetarian';
    }
    return { ...INITIAL_ANSWERS, ...parsed };
  } catch {
    return INITIAL_ANSWERS;
  }
}

export async function saveOnboardingAnswers(answers: OnboardingAnswers) {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
  } catch {
    // Persistence is best effort; the in-memory state stays authoritative.
  }
}

/** Starts a fresh onboarding draft, e.g. right after sign up. */
export async function startOnboardingDraft(patch: Partial<OnboardingAnswers>) {
  await saveOnboardingAnswers({ ...INITIAL_ANSWERS, ...patch });
}

export async function clearOnboardingAnswers() {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
