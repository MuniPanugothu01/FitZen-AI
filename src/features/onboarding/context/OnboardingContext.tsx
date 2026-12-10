import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  INITIAL_ANSWERS,
  clearOnboardingAnswers,
  loadOnboardingAnswers,
  saveOnboardingAnswers,
} from '@/src/features/onboarding/data/onboardingStorage';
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

type OnboardingContextValue = {
  answers: OnboardingAnswers;
  /** True once saved answers have been loaded from the device. */
  hydrated: boolean;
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
  const [answers, setAnswers] = useState<OnboardingAnswers>(INITIAL_ANSWERS);
  const [hydrated, setHydrated] = useState(false);
  const [introSlideIndex, setIntroSlideIndexState] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadOnboardingAnswers().then((saved) => {
      if (cancelled) return;
      setAnswers(saved);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (hydrated) saveOnboardingAnswers(answers);
  }, [answers, hydrated]);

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

  const setIntroSlideIndex = useCallback((index: number) => {
    setIntroSlideIndexState(Math.max(0, index));
  }, []);

  const value = useMemo(
    () => ({
      answers,
      hydrated,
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
