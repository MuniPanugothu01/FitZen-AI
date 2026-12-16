import type {
  ActivityLevelId,
  AllergyId,
  ExperienceLevelId,
  HealthConditionId,
  InjuryId,
  LanguageId,
  SessionDurationMin,
  UnitSystem,
  WorkoutLocationId,
} from '@/src/types/onboarding';

export type CardOption<T> = {
  id: T;
  title: string;
  description: string;
};

export type ChipOption<T> = {
  id: T;
  label: string;
};

export const ACTIVITY_LEVEL_OPTIONS: CardOption<ActivityLevelId>[] = [
  {
    id: 'sedentary',
    title: 'Sedentary',
    description: 'Mostly sitting, little or no exercise.',
  },
  {
    id: 'light',
    title: 'Lightly Active',
    description: 'Light exercise or walking 1–3 days a week.',
  },
  {
    id: 'moderate',
    title: 'Moderately Active',
    description: 'Moderate exercise 3–5 days a week.',
  },
  {
    id: 'active',
    title: 'Very Active',
    description: 'Hard exercise 6–7 days a week.',
  },
  {
    id: 'very_active',
    title: 'Extremely Active',
    description: 'Physical job or training twice a day.',
  },
];

export const EXPERIENCE_LEVEL_OPTIONS: CardOption<ExperienceLevelId>[] = [
  {
    id: 'beginner',
    title: 'Beginner',
    description: 'New to training or returning after a long break.',
  },
  {
    id: 'intermediate',
    title: 'Intermediate',
    description: 'Training regularly for 6 months or more.',
  },
  {
    id: 'advanced',
    title: 'Advanced',
    description: 'Several years of consistent, structured training.',
  },
];

export const WORKOUT_LOCATION_OPTIONS: CardOption<WorkoutLocationId>[] = [
  {
    id: 'home',
    title: 'Home',
    description: 'Bodyweight or minimal equipment workouts.',
  },
  {
    id: 'gym',
    title: 'Gym',
    description: 'Full access to machines and free weights.',
  },
  {
    id: 'outdoor',
    title: 'Outdoor',
    description: 'Parks, tracks and open spaces.',
  },
  {
    id: 'mixed',
    title: 'Mixed',
    description: 'A bit of everything, depending on the day.',
  },
];

export const SESSION_DURATION_OPTIONS: CardOption<SessionDurationMin>[] = [
  { id: 15, title: '15 min', description: 'Quick sessions for busy days.' },
  { id: 30, title: '30 min', description: 'Efficient and easy to stick with.' },
  {
    id: 45,
    title: '45 min',
    description: 'Room for warm-up, work and cool-down.',
  },
  {
    id: 60,
    title: '60 min',
    description: 'Full sessions for steady progress.',
  },
  {
    id: 90,
    title: '90 min',
    description: 'Extended training for advanced goals.',
  },
];

export const ALLERGY_OPTIONS: ChipOption<AllergyId>[] = [
  { id: 'none', label: 'No allergies' },
  { id: 'peanuts', label: 'Peanuts' },
  { id: 'tree_nuts', label: 'Tree nuts' },
  { id: 'dairy', label: 'Dairy' },
  { id: 'eggs', label: 'Eggs' },
  { id: 'gluten', label: 'Gluten' },
  { id: 'soy', label: 'Soy' },
  { id: 'fish', label: 'Fish' },
  { id: 'shellfish', label: 'Shellfish' },
  { id: 'sesame', label: 'Sesame' },
];

export const HEALTH_CONDITION_OPTIONS: ChipOption<HealthConditionId>[] = [
  { id: 'none', label: 'None' },
  { id: 'diabetes', label: 'Diabetes' },
  { id: 'hypertension', label: 'High blood pressure' },
  { id: 'heart_condition', label: 'Heart condition' },
  { id: 'thyroid', label: 'Thyroid' },
  { id: 'pcos', label: 'PCOS' },
  { id: 'pregnancy', label: 'Pregnancy' },
  { id: 'eating_disorder_history', label: 'Eating disorder history' },
];

export const INJURY_OPTIONS: ChipOption<InjuryId>[] = [
  { id: 'none', label: 'None' },
  { id: 'knee', label: 'Knee' },
  { id: 'back', label: 'Back' },
  { id: 'shoulder', label: 'Shoulder' },
  { id: 'ankle', label: 'Ankle' },
  { id: 'wrist', label: 'Wrist' },
  { id: 'hip', label: 'Hip' },
  { id: 'neck', label: 'Neck' },
];

/** ISO 3166-1 alpha-2; `ZZ` means other. */
export const COUNTRY_OPTIONS: ChipOption<string>[] = [
  { id: 'IN', label: 'India' },
  { id: 'US', label: 'United States' },
  { id: 'GB', label: 'United Kingdom' },
  { id: 'CA', label: 'Canada' },
  { id: 'AU', label: 'Australia' },
  { id: 'AE', label: 'UAE' },
  { id: 'SA', label: 'Saudi Arabia' },
  { id: 'SG', label: 'Singapore' },
  { id: 'DE', label: 'Germany' },
  { id: 'FR', label: 'France' },
  { id: 'ES', label: 'Spain' },
  { id: 'IT', label: 'Italy' },
  { id: 'NL', label: 'Netherlands' },
  { id: 'IE', label: 'Ireland' },
  { id: 'NZ', label: 'New Zealand' },
  { id: 'ZA', label: 'South Africa' },
  { id: 'NG', label: 'Nigeria' },
  { id: 'BR', label: 'Brazil' },
  { id: 'MX', label: 'Mexico' },
  { id: 'JP', label: 'Japan' },
  { id: 'ZZ', label: 'Other' },
];

export const LANGUAGE_OPTIONS: ChipOption<LanguageId>[] = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'ta', label: 'தமிழ்' },
  { id: 'te', label: 'తెలుగు' },
  { id: 'kn', label: 'ಕನ್ನಡ' },
  { id: 'ml', label: 'മലയാളം' },
  { id: 'mr', label: 'मराठी' },
  { id: 'bn', label: 'বাংলা' },
  { id: 'es', label: 'Español' },
  { id: 'fr', label: 'Français' },
  { id: 'de', label: 'Deutsch' },
  { id: 'ar', label: 'العربية' },
];

export const UNIT_SYSTEM_OPTIONS: CardOption<UnitSystem>[] = [
  { id: 'metric', title: 'Metric', description: 'Kilograms and centimetres.' },
  { id: 'imperial', title: 'Imperial', description: 'Pounds and inches.' },
];
