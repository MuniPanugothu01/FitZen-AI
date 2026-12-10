export type FitnessGoalId =
  'lose_weight' | 'gain_weight' | 'build_muscle' | 'keep_fit';

export type GenderId = 'male' | 'female' | 'not_defined';

export type BirthdayValue = {
  month: number; // 0-11
  day: number; // 1-31
  year: number;
};

export type HeightUnit = 'CM' | 'FT';
export type WeightUnit = 'KG' | 'LBS';
export type UnitSystem = 'metric' | 'imperial';

export type DietId =
  'non_vegetarian' | 'eggetarian' | 'vegetarian' | 'vegan' | 'pescetarian';

export type ActivityId =
  | 'running'
  | 'walking'
  | 'cycling'
  | 'weightlifting'
  | 'yoga'
  | 'pilates'
  | 'hiit'
  | 'swimming'
  | 'boot_camp'
  | 'home_workouts'
  | 'dance'
  | 'community_workouts'
  | 'other';

export type WorkoutFrequencyId =
  '1_2_days' | '3_4_days' | '5_6_days' | 'every_day';

export type ActivityLevelId =
  'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export type ExperienceLevelId = 'beginner' | 'intermediate' | 'advanced';

export type WorkoutLocationId = 'home' | 'gym' | 'outdoor' | 'mixed';

export type SessionDurationMin = 15 | 30 | 45 | 60 | 90;

export type AllergyId =
  | 'peanuts'
  | 'tree_nuts'
  | 'dairy'
  | 'eggs'
  | 'gluten'
  | 'soy'
  | 'fish'
  | 'shellfish'
  | 'sesame'
  | 'none';

export type HealthConditionId =
  | 'diabetes'
  | 'hypertension'
  | 'heart_condition'
  | 'thyroid'
  | 'pcos'
  | 'pregnancy'
  | 'eating_disorder_history'
  | 'none';

export type InjuryId =
  'knee' | 'back' | 'shoulder' | 'ankle' | 'wrist' | 'hip' | 'neck' | 'none';

export type LanguageId =
  | 'en'
  | 'hi'
  | 'ta'
  | 'te'
  | 'kn'
  | 'ml'
  | 'mr'
  | 'bn'
  | 'es'
  | 'fr'
  | 'de'
  | 'ar';

/** In-app onboarding state. Converted to `OnboardingPayload` for the API. */
export type OnboardingAnswers = {
  displayName: string | null;
  fitnessGoal: FitnessGoalId | null;
  gender: GenderId | null;
  birthday: BirthdayValue | null;
  heightCm: number | null;
  heightUnit: HeightUnit;
  weightKg: number | null;
  targetWeightKg: number | null;
  weightUnit: WeightUnit;
  activityLevel: ActivityLevelId | null;
  experienceLevel: ExperienceLevelId | null;
  workoutLocation: WorkoutLocationId | null;
  workoutFrequency: WorkoutFrequencyId | null;
  sessionDurationMin: SessionDurationMin | null;
  activities: ActivityId[];
  diet: DietId | null;
  allergies: AllergyId[];
  allergiesOther: string;
  healthConditions: HealthConditionId[];
  injuries: InjuryId[];
  healthDataConsent: boolean;
  country: string | null;
  timezone: string | null;
  language: LanguageId | null;
  unitSystem: UnitSystem;
};

/** `PUT /v1/onboarding` body — must match docs/architecture/07-api-contracts.md §5. */
export type OnboardingPayload = {
  schemaVersion: 1;
  displayName: string;
  fitnessGoal: FitnessGoalId;
  gender: GenderId;
  birthDate: string;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevelId;
  experienceLevel: ExperienceLevelId;
  workoutLocation: WorkoutLocationId;
  workoutFrequency: WorkoutFrequencyId;
  sessionDurationMin: SessionDurationMin;
  activities: ActivityId[];
  diet: DietId;
  allergies: AllergyId[];
  allergiesOther: string | null;
  healthConditions: HealthConditionId[];
  injuries: InjuryId[];
  healthDataConsent: boolean;
  country: string;
  timezone: string;
  language: LanguageId;
  unitSystem: UnitSystem;
};
