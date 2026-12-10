import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import {
  INITIAL_ANSWERS,
  clearOnboardingAnswers,
  loadOnboardingDraft,
  saveOnboardingDraft,
} from '@/src/features/onboarding/data/onboardingStorage';
import {
  fromOnboardingDraft,
  hasOnboardingProgress,
  toOnboardingDraft,
} from '@/src/features/onboarding/utils/onboardingDraft';
import { profileApi } from '@/src/lib/api/profileApi';
import { ApiError } from '@/src/lib/api/errors';
import type {
  ActivityId,
  AllergyId,
  BirthdayValue,
  DietId,
  FitnessGoalId,
  GenderId,
  HealthConditionId,
  HeightUnit,
  InjuryId,
  OnboardingAnswers,
  UnitSystem,
  WeightUnit,
  WorkoutFrequencyId,
} from '@/src/types/onboarding';

type ExclusiveListKey = 'allergies' | 'healthConditions' | 'injuries';
type ExclusiveListItem = AllergyId | HealthConditionId | InjuryId;

/** Server copy of the draft; separate from the on-device copy. */
export type DraftSyncStatus = 'local_only' | 'saving' | 'saved' | 'offline' | 'error';

const DRAFT_SYNC_DEBOUNCE_MS = 1500;

type OnboardingContextValue = {
  answers: OnboardingAnswers;
  /** True once saved answers have been loaded from the device. */
  hydrated: boolean;
  draftSyncStatus: DraftSyncStatus;
  /** Clears the draft after the server confirmed the submitted profile. */
  completeOnboarding: () => void;
  setAnswer: <K extends keyof OnboardingAnswers>(
    key: K,
    value: OnboardingAnswers[K],
  ) => void;
  /** Toggles an item in a list where `none` excludes every other choice. */
  toggleExclusiveItem: (key: ExclusiveListKey, id: ExclusiveListItem) => void;
  setFitnessGoal: (goal: FitnessGoalId) => void;
  setGender: (gender: GenderId) => void;
  setBirthday: (birthday: BirthdayValue) => void;
  setHeightCm: (cm: number) => void;
  setHeightUnit: (unit: HeightUnit) => void;
  setWeightKg: (kg: number) => void;
  setTargetWeightKg: (kg: number) => void;
  setWeightUnit: (unit: WeightUnit) => void;
  setUnitSystem: (system: UnitSystem) => void;
  setDiet: (diet: DietId) => void;
  toggleActivity: (activity: ActivityId) => void;
  setWorkoutFrequency: (frequency: WorkoutFrequencyId) => void;
  resetOnboarding: () => void;
  introSlideIndex: number;
  setIntroSlideIndex: (index: number) => void;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

function unitsFor(system: UnitSystem) {
  return system === 'imperial'
    ? {
        unitSystem: system,
        heightUnit: 'FT' as const,
        weightUnit: 'LBS' as const,
      }
    : {
        unitSystem: system,
        heightUnit: 'CM' as const,
        weightUnit: 'KG' as const,
      };
}

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { status: authStatus, user } = useAuth();
  const userId = user?.id ?? null;
  const userDisplayName = user?.displayName ?? null;
  const [answers, setAnswers] = useState<OnboardingAnswers>(INITIAL_ANSWERS);
  const [hydrated, setHydrated] = useState(false);
  const [reconciledFor, setReconciledFor] = useState<string | null>(null);
  const [draftSyncStatus, setDraftSyncStatus] = useState<DraftSyncStatus>('local_only');
  const [introSlideIndex, setIntroSlideIndexState] = useState(0);
  const ownerRef = useRef<string | null>(null);
  const reconciledRef = useRef<string | null>(null);
  const answersRef = useRef(answers);
  const lastSyncedRef = useRef<string | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    let cancelled = false;
    loadOnboardingDraft().then((saved) => {
      if (cancelled) return;
      ownerRef.current = saved.ownerUserId;
      setAnswers(saved.answers);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Bind the draft to the signed-in user: another user's draft is discarded,
  // answers given before sign-in are adopted, and an empty local draft is
  // resumed from the server copy.
  useEffect(() => {
    if (!hydrated || authStatus === 'restoring' || !userId || reconciledRef.current === userId) return;
    reconciledRef.current = userId;
    let base = answersRef.current;
    if (ownerRef.current && ownerRef.current !== userId) {
      base = INITIAL_ANSWERS;
      lastSyncedRef.current = null;
    }
    if (!base.displayName && userDisplayName) base = { ...base, displayName: userDisplayName };
    ownerRef.current = userId;
    completedRef.current = false;
    setAnswers(base);
    setReconciledFor(userId);

    if (hasOnboardingProgress(base)) return;
    let cancelled = false;
    profileApi
      .getDraft()
      .then(({ draft }) => {
        if (cancelled || !draft || hasOnboardingProgress(answersRef.current)) return;
        const merged = { ...answersRef.current, ...fromOnboardingDraft(draft) };
        lastSyncedRef.current = JSON.stringify(toOnboardingDraft(merged));
        setAnswers(merged);
        setDraftSyncStatus('saved');
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [hydrated, authStatus, userId, userDisplayName]);

  useEffect(() => {
    if (hydrated) saveOnboardingDraft({ ownerUserId: ownerRef.current, answers });
  }, [answers, hydrated]);

  useEffect(() => {
    if (!userId || reconciledFor !== userId || completedRef.current) return;
    const draft = toOnboardingDraft(answers);
    if (!draft) return;
    const serialized = JSON.stringify(draft);
    if (serialized === lastSyncedRef.current) return;

    const timer = setTimeout(() => {
      setDraftSyncStatus('saving');
      profileApi
        .saveDraft(draft)
        .then(() => {
          lastSyncedRef.current = serialized;
          setDraftSyncStatus('saved');
        })
        .catch((error) => {
          if (error instanceof ApiError && error.code === 'CONFLICT') {
            // Onboarding already completed on the server; drafts are closed.
            completedRef.current = true;
            setDraftSyncStatus('saved');
            return;
          }
          const offline = error instanceof ApiError && (error.kind === 'network' || error.kind === 'timeout');
          setDraftSyncStatus(offline ? 'offline' : 'error');
        });
    }, DRAFT_SYNC_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [answers, userId, reconciledFor]);

  const setAnswer = useCallback(
    <K extends keyof OnboardingAnswers>(
      key: K,
      value: OnboardingAnswers[K],
    ) => {
      setAnswers((current) => ({ ...current, [key]: value }));
    },
    [],
  );

  const toggleExclusiveItem = useCallback(
    (key: ExclusiveListKey, id: ExclusiveListItem) => {
      setAnswers((current) => {
        const list = current[key] as ExclusiveListItem[];
        let next: ExclusiveListItem[];
        if (id === 'none') {
          next = list.includes('none') ? [] : ['none'];
        } else {
          const withoutNone = list.filter((item) => item !== 'none');
          next = withoutNone.includes(id)
            ? withoutNone.filter((item) => item !== id)
            : [...withoutNone, id];
        }
        return { ...current, [key]: next };
      });
    },
    [],
  );

  const setFitnessGoal = useCallback((goal: FitnessGoalId) => {
    setAnswers((current) => ({ ...current, fitnessGoal: goal }));
  }, []);

  const setGender = useCallback((gender: GenderId) => {
    setAnswers((current) => ({ ...current, gender }));
  }, []);

  const setBirthday = useCallback((birthday: BirthdayValue) => {
    setAnswers((current) => ({ ...current, birthday }));
  }, []);

  const setHeightCm = useCallback((heightCm: number) => {
    setAnswers((current) => ({ ...current, heightCm }));
  }, []);

  const setUnitSystem = useCallback((system: UnitSystem) => {
    setAnswers((current) => ({ ...current, ...unitsFor(system) }));
  }, []);

  const setHeightUnit = useCallback(
    (heightUnit: HeightUnit) => {
      setUnitSystem(heightUnit === 'FT' ? 'imperial' : 'metric');
    },
    [setUnitSystem],
  );

  const setWeightKg = useCallback((weightKg: number) => {
    setAnswers((current) => ({ ...current, weightKg }));
  }, []);

  const setTargetWeightKg = useCallback((targetWeightKg: number) => {
    setAnswers((current) => ({ ...current, targetWeightKg }));
  }, []);

  const setWeightUnit = useCallback(
    (weightUnit: WeightUnit) => {
      setUnitSystem(weightUnit === 'LBS' ? 'imperial' : 'metric');
    },
    [setUnitSystem],
  );

  const setDiet = useCallback((diet: DietId) => {
    setAnswers((current) => ({ ...current, diet }));
  }, []);

  const toggleActivity = useCallback((activity: ActivityId) => {
    setAnswers((current) => {
      const exists = current.activities.includes(activity);
      return {
        ...current,
        activities: exists
          ? current.activities.filter((id) => id !== activity)
          : [...current.activities, activity],
      };
    });
  }, []);

  const setWorkoutFrequency = useCallback((frequency: WorkoutFrequencyId) => {
    setAnswers((current) => ({ ...current, workoutFrequency: frequency }));
  }, []);

  const resetOnboarding = useCallback(() => {
    setAnswers(INITIAL_ANSWERS);
    clearOnboardingAnswers();
  }, []);

  const completeOnboarding = useCallback(() => {
    completedRef.current = true;
    lastSyncedRef.current = null;
    setAnswers(INITIAL_ANSWERS);
    clearOnboardingAnswers();
  }, []);

  const setIntroSlideIndex = useCallback((index: number) => {
    setIntroSlideIndexState(Math.max(0, index));
  }, []);

  const value = useMemo(
    () => ({
      answers,
      hydrated,
      draftSyncStatus,
      completeOnboarding,
      setAnswer,
      toggleExclusiveItem,
      setFitnessGoal,
      setGender,
      setBirthday,
      setHeightCm,
      setHeightUnit,
      setWeightKg,
      setTargetWeightKg,
      setWeightUnit,
      setUnitSystem,
      setDiet,
      toggleActivity,
      setWorkoutFrequency,
      resetOnboarding,
      introSlideIndex,
      setIntroSlideIndex,
    }),
    [
      answers,
      hydrated,
      draftSyncStatus,
      completeOnboarding,
      setAnswer,
      toggleExclusiveItem,
      setFitnessGoal,
      setGender,
      setBirthday,
      setHeightCm,
      setHeightUnit,
      setWeightKg,
      setTargetWeightKg,
      setWeightUnit,
      setUnitSystem,
      setDiet,
      toggleActivity,
      setWorkoutFrequency,
      resetOnboarding,
      introSlideIndex,
      setIntroSlideIndex,
    ],
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within OnboardingProvider');
  }
  return context;
}
