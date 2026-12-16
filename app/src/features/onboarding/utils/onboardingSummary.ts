import type { OnboardingAnswers } from '@/src/types/onboarding';
import { ACTIVITY_OPTIONS } from '@/src/features/onboarding/data/activities';
import { DIET_OPTIONS } from '@/src/features/onboarding/data/diets';
import { FITNESS_GOALS } from '@/src/features/onboarding/data/goals';
import { WORKOUT_FREQUENCY_OPTIONS } from '@/src/features/onboarding/data/workoutFrequency';
import {
  ACTIVITY_LEVEL_OPTIONS,
  ALLERGY_OPTIONS,
  COUNTRY_OPTIONS,
  EXPERIENCE_LEVEL_OPTIONS,
  HEALTH_CONDITION_OPTIONS,
  INJURY_OPTIONS,
  LANGUAGE_OPTIONS,
  SESSION_DURATION_OPTIONS,
  WORKOUT_LOCATION_OPTIONS,
} from '@/src/features/onboarding/data/profileOptions';
import { getAgeYears } from '@/src/features/onboarding/utils/onboardingValidation';

const LBS_PER_KG = 2.20462;
const CM_PER_INCH = 2.54;
const EMPTY = '—';

type Labeled = { id: string | number; title?: string; label?: string };

function labelOf(options: Labeled[], id: string | number | null) {
  const match = options.find((option) => option.id === id);
  return match ? (match.title ?? match.label ?? String(id)) : EMPTY;
}

function labelsOf(options: Labeled[], ids: (string | number)[]) {
  if (ids.length === 0) return EMPTY;
  return ids.map((id) => labelOf(options, id)).join(', ');
}

export type SummaryRow = { label: string; value: string };

export function getOnboardingSummaryRows(
  answers: OnboardingAnswers,
): SummaryRow[] {
  const imperial = answers.unitSystem === 'imperial';
  const weight = (kg: number | null) => {
    if (kg == null) return EMPTY;
    return imperial
      ? `${(kg * LBS_PER_KG).toFixed(1)} lbs`
      : `${kg.toFixed(1)} kg`;
  };
  const height =
    answers.heightCm == null
      ? EMPTY
      : imperial
        ? `${(answers.heightCm / CM_PER_INCH).toFixed(1)} in`
        : `${answers.heightCm.toFixed(1)} cm`;

  const allergies = labelsOf(ALLERGY_OPTIONS, answers.allergies);
  const other = answers.allergiesOther.trim();

  return [
    { label: 'Name', value: answers.displayName?.trim() || EMPTY },
    { label: 'Goal', value: labelOf(FITNESS_GOALS, answers.fitnessGoal) },
    {
      label: 'Age',
      value: answers.birthday ? String(getAgeYears(answers.birthday)) : EMPTY,
    },
    { label: 'Height', value: height },
    { label: 'Weight', value: weight(answers.weightKg) },
    { label: 'Target weight', value: weight(answers.targetWeightKg) },
    {
      label: 'Activity level',
      value: labelOf(ACTIVITY_LEVEL_OPTIONS, answers.activityLevel),
    },
    {
      label: 'Experience',
      value: labelOf(EXPERIENCE_LEVEL_OPTIONS, answers.experienceLevel),
    },
    {
      label: 'Location',
      value: labelOf(WORKOUT_LOCATION_OPTIONS, answers.workoutLocation),
    },
    {
      label: 'Frequency',
      value: labelOf(WORKOUT_FREQUENCY_OPTIONS, answers.workoutFrequency),
    },
    {
      label: 'Session length',
      value: labelOf(SESSION_DURATION_OPTIONS, answers.sessionDurationMin),
    },
    {
      label: 'Activities',
      value: labelsOf(ACTIVITY_OPTIONS, answers.activities),
    },
    { label: 'Diet', value: labelOf(DIET_OPTIONS, answers.diet) },
    { label: 'Allergies', value: other ? `${allergies}, ${other}` : allergies },
    {
      label: 'Health',
      value: labelsOf(HEALTH_CONDITION_OPTIONS, answers.healthConditions),
    },
    { label: 'Injuries', value: labelsOf(INJURY_OPTIONS, answers.injuries) },
    { label: 'Country', value: labelOf(COUNTRY_OPTIONS, answers.country) },
    { label: 'Language', value: labelOf(LANGUAGE_OPTIONS, answers.language) },
    { label: 'Units', value: imperial ? 'Imperial' : 'Metric' },
    { label: 'Timezone', value: answers.timezone ?? EMPTY },
  ];
}
