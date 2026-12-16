import type { WorkoutFrequencyId } from '@/src/types/onboarding';

export type WorkoutFrequencyOption = {
  id: WorkoutFrequencyId;
  title: string;
  description: string;
  accessibilityLabel: string;
};

export const WORKOUT_FREQUENCY_OPTIONS: WorkoutFrequencyOption[] = [
  {
    id: '1_2_days',
    title: '1–2 Days',
    description: 'Perfect for easing into a fitness routine.',
    accessibilityLabel: 'Select 1 to 2 days per week',
  },
  {
    id: '3_4_days',
    title: '3–4 Days',
    description: 'Balanced schedule for steady progress.',
    accessibilityLabel: 'Select 3 to 4 days per week',
  },
  {
    id: '5_6_days',
    title: '5–6 Days',
    description: 'Ideal for advanced training and growth.',
    accessibilityLabel: 'Select 5 to 6 days per week',
  },
  {
    id: 'every_day',
    title: 'Every Day',
    description: 'For consistent, high-intensity routines.',
    accessibilityLabel: 'Select every day workouts',
  },
];
