import type {
  Activity,
  ActivityLevel,
  Allergy,
  Diet,
  ExperienceLevel,
  FitnessGoal,
  Gender,
  HealthCondition,
  Injury,
  Language,
  OnboardingPayload as ContractOnboardingPayload,
  SessionDuration,
  UnitSystem as ContractUnitSystem,
  WorkoutFrequency,
  WorkoutLocation,
} from '@fitzen/contracts';

/** Enum ids come from the shared API contract (packages/contracts). */
export type FitnessGoalId = FitnessGoal;
export type GenderId = Gender;
export type DietId = Diet;
export type ActivityId = Activity;
export type WorkoutFrequencyId = WorkoutFrequency;
export type ActivityLevelId = ActivityLevel;
export type ExperienceLevelId = ExperienceLevel;
export type WorkoutLocationId = WorkoutLocation;
export type SessionDurationMin = SessionDuration;
export type AllergyId = Allergy;
export type HealthConditionId = HealthCondition;
export type InjuryId = Injury;
export type LanguageId = Language;
export type UnitSystem = ContractUnitSystem;

export type BirthdayValue = {
  month: number; // 0-11
  day: number; // 1-31
  year: number;
};

export type HeightUnit = 'CM' | 'FT';
export type WeightUnit = 'KG' | 'LBS';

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

/** `PUT /v1/onboarding` body, defined by the shared contract. */
export type OnboardingPayload = ContractOnboardingPayload;
