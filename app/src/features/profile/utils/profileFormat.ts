import type {
  ActivityLevel,
  Diet,
  ExperienceLevel,
  FitnessGoal,
  Gender,
  Language,
  ProfileResponse,
  UnitSystem,
  WorkoutFrequency,
  WorkoutLocation,
} from '@fitzen/contracts';

/** Display labels for stored enum values. Kept free of image imports so plain Node tests can load it. */
export const GOAL_LABELS: Record<FitnessGoal, string> = {
  lose_weight: 'Lose weight',
  gain_weight: 'Gain weight',
  build_muscle: 'Build muscle',
  keep_fit: 'Keep fit',
};

export const GENDER_LABELS: Record<Gender, string> = {
  male: 'Male',
  female: 'Female',
  not_defined: 'Prefer not to say',
};

export const ACTIVITY_LEVEL_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary',
  light: 'Lightly active',
  moderate: 'Moderately active',
  active: 'Very active',
  very_active: 'Extremely active',
};

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export const LOCATION_LABELS: Record<WorkoutLocation, string> = {
  home: 'Home',
  gym: 'Gym',
  outdoor: 'Outdoor',
  mixed: 'Mixed',
};

export const FREQUENCY_LABELS: Record<WorkoutFrequency, string> = {
  '1_2_days': '1–2 days a week',
  '3_4_days': '3–4 days a week',
  '5_6_days': '5–6 days a week',
  every_day: 'Every day',
};

export const DIET_LABELS: Record<Diet, string> = {
  non_vegetarian: 'Non-vegetarian',
  eggetarian: 'Eggetarian',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  pescetarian: 'Pescetarian',
};

const KG_PER_LB = 0.45359237;
const CM_PER_IN = 2.54;

export const kgToLb = (kg: number) => kg / KG_PER_LB;
export const lbToKg = (lb: number) => lb * KG_PER_LB;

export function formatWeight(kg: number, units: UnitSystem): string {
  if (units === 'imperial') return `${Math.round(kgToLb(kg))} lb`;
  return `${Math.round(kg * 10) / 10} kg`;
}

export function formatHeight(cm: number, units: UnitSystem): string {
  if (units === 'imperial') {
    const totalIn = Math.round(cm / CM_PER_IN);
    return `${Math.floor(totalIn / 12)}′ ${totalIn % 12}″`;
  }
  return `${Math.round(cm)} cm`;
}

export function firstName(displayName: string): string {
  return displayName.trim().split(/\s+/)[0] ?? displayName;
}

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  hi: 'Hindi',
  ta: 'Tamil',
  te: 'Telugu',
  kn: 'Kannada',
  ml: 'Malayalam',
  mr: 'Marathi',
  bn: 'Bengali',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  ar: 'Arabic',
};

/** "home_workouts" -> "Home workouts" */
export function humanize(id: string): string {
  const text = id.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const listOrNone = (items: readonly string[], noneLabel: string) => {
  const real = items.filter((i) => i !== 'none');
  return real.length ? real.map(humanize).join(', ') : noneLabel;
};

export type DetailRow = { label: string; value: string };
export type DetailSection = { title: string; rows: DetailRow[] };

/**
 * Read-only profile sections, built only from what the server returned.
 * `fromCache`: the device copy omits health lists, so they are not shown.
 */
export function profileDetailSections(
  { profile, targets }: ProfileResponse,
  options: { fromCache?: boolean } = {},
): DetailSection[] {
  const u = profile.unitSystem;
  const allergies = listOrNone(profile.allergies, 'No allergies');
  return [
    {
      title: 'Body',
      rows: [
        { label: 'Age', value: `${profile.ageYears} years` },
        { label: 'Gender', value: GENDER_LABELS[profile.gender] },
        { label: 'Height', value: formatHeight(profile.heightCm, u) },
        { label: 'Current weight', value: formatWeight(profile.weightKg, u) },
        { label: 'Target weight', value: formatWeight(profile.targetWeightKg, u) },
      ],
    },
    {
      title: 'Daily targets',
      rows: [
        { label: 'Calories', value: `${targets.calories} kcal` },
        { label: 'Protein', value: `${targets.proteinG} g` },
        { label: 'Carbs', value: `${targets.carbsG} g` },
        { label: 'Fat', value: `${targets.fatG} g` },
        ...(targets.waterMl
          ? [{ label: 'Water', value: `${(targets.waterMl / 1000).toFixed(1)} L (${Math.ceil(targets.waterMl / 250)} glasses)` }]
          : []),
        { label: 'BMR', value: `${targets.bmrKcal} kcal` },
        { label: 'TDEE', value: `${targets.tdeeKcal} kcal` },
      ],
    },
    {
      title: 'Training',
      rows: [
        { label: 'Goal', value: GOAL_LABELS[profile.fitnessGoal] },
        { label: 'Activity level', value: ACTIVITY_LEVEL_LABELS[profile.activityLevel] },
        { label: 'Experience', value: EXPERIENCE_LABELS[profile.experienceLevel] },
        { label: 'Location', value: LOCATION_LABELS[profile.workoutLocation] },
        { label: 'Frequency', value: FREQUENCY_LABELS[profile.workoutFrequency] },
        { label: 'Session length', value: `${profile.sessionDurationMin} min` },
        { label: 'Activities', value: profile.activities.map(humanize).join(', ') },
      ],
    },
    {
      title: 'Nutrition',
      rows: [
        { label: 'Diet', value: DIET_LABELS[profile.diet] },
        { label: 'Allergies', value: profile.allergiesOther ? `${allergies}, ${profile.allergiesOther}` : allergies },
      ],
    },
    {
      title: 'Health',
      rows: !profile.healthDataConsent
        ? [{ label: 'Health data', value: 'Not shared' }]
        : options.fromCache
          ? [{ label: 'Health data', value: 'Available when online' }]
          : [
            { label: 'Conditions', value: listOrNone(profile.healthConditions, 'None') },
            { label: 'Injuries', value: listOrNone(profile.injuries, 'None') },
          ],
    },
    {
      title: 'Preferences',
      rows: [
        { label: 'Country', value: profile.country },
        { label: 'Language', value: LANGUAGE_NAMES[profile.language] },
        { label: 'Units', value: u === 'metric' ? 'Metric (kg, cm)' : 'Imperial (lb, ft)' },
        { label: 'Time zone', value: profile.timezone },
      ],
    },
  ];
}

export function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
