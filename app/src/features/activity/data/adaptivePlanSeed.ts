import type { ImageSource } from 'expo-image';
import type { WorkoutThemeImages } from '@/src/features/workout/data/workoutPlanSeed';

export type AdaptivePlanSlide = {
  id: string;
  workoutLabel: string;
  kcal: string;
  description: string;
  /** Same dark/light athlete art as WorkoutDayCard. */
  images: WorkoutThemeImages;
};

export type AdaptivePlanItem = {
  id: string;
  time: string;
  title: string;
  badge: string;
  accent: string;
  accentSoft: string;
  accentGlow: string;
  badgeText: string;
  slides: AdaptivePlanSlide[];
};

const CHEST: WorkoutThemeImages = {
  dark: require('@/assets/images/workout/day1-chest.jpg'),
  light: require('@/assets/images/workout/day1-chest-lt.jpg'),
};
const RECOVERY: WorkoutThemeImages = {
  dark: require('@/assets/images/workout/day2-recovery.jpg'),
  light: require('@/assets/images/workout/day2-recovery-lt.jpg'),
};
const BICEPS: WorkoutThemeImages = {
  dark: require('@/assets/images/workout/day3-biceps.jpg'),
  light: require('@/assets/images/workout/day3-biceps-lt.jpg'),
};
const LEGS: WorkoutThemeImages = {
  dark: require('@/assets/images/workout/day4-legs.jpg'),
  light: require('@/assets/images/workout/day4-legs-lt.jpg'),
};
const SHOULDERS: WorkoutThemeImages = {
  dark: require('@/assets/images/workout/day5-shoulder-card.jpg'),
  light: require('@/assets/images/workout/day5-shoulder-card-lt.jpg'),
  fit: 'contain',
};
const CARDIO: WorkoutThemeImages = {
  dark: require('@/assets/images/workout/day6-cardio.jpg'),
  light: require('@/assets/images/workout/day6-cardio-lt.jpg'),
};

/** Project accents — lime / teal / orange. Workout-matched day-card art. */
export const ADAPTIVE_PLANS: AdaptivePlanItem[] = [
  {
    id: 'plan-1',
    time: '8:00 AM',
    title: 'Original Plan',
    badge: 'Plan 1',
    accent: '#E2F163',
    accentSoft: 'rgba(226, 241, 99, 0.2)',
    accentGlow: 'rgba(226, 241, 99, 0.55)',
    badgeText: '#0A0A0A',
    slides: [
      {
        id: 'p1-s1',
        workoutLabel: 'Strength Training',
        kcal: '2,200 kcal',
        description: 'Full body strength workout high intensity',
        images: BICEPS,
      },
      {
        id: 'p1-s2',
        workoutLabel: 'HIIT Circuit',
        kcal: '2,450 kcal',
        description: 'Explosive intervals with compound lifts',
        images: CARDIO,
      },
      {
        id: 'p1-s3',
        workoutLabel: 'Power Lifting',
        kcal: '2,380 kcal',
        description: 'Heavy compounds focus on progressive overload',
        images: CHEST,
      },
    ],
  },
  {
    id: 'plan-2',
    time: '1:30 PM',
    title: 'AI Adjustment',
    badge: 'Plan 2',
    accent: '#20A98B',
    accentSoft: 'rgba(32, 169, 139, 0.2)',
    accentGlow: 'rgba(32, 169, 139, 0.5)',
    badgeText: '#FFFFFF',
    slides: [
      {
        id: 'p2-s1',
        workoutLabel: 'Light workout',
        kcal: '2,020 kcal',
        description: 'Adjusting intensity & calories added protein snack',
        images: RECOVERY,
      },
      {
        id: 'p2-s2',
        workoutLabel: 'Yoga Flow',
        kcal: '1,860 kcal',
        description: 'Mobility focused flow to recover active muscles',
        images: RECOVERY,
      },
      {
        id: 'p2-s3',
        workoutLabel: 'Active Recovery',
        kcal: '1,920 kcal',
        description: 'Low impact movement with breath work',
        images: LEGS,
      },
    ],
  },
  {
    id: 'plan-3',
    time: '6:00 PM',
    title: 'Final Plan',
    badge: 'Plan 3',
    accent: '#F08A3A',
    accentSoft: 'rgba(240, 138, 58, 0.2)',
    accentGlow: 'rgba(240, 138, 58, 0.5)',
    badgeText: '#FFFFFF',
    slides: [
      {
        id: 'p3-s1',
        workoutLabel: 'Strength Training',
        kcal: '2,200 kcal',
        description: 'Full body strength workout high intensity',
        images: SHOULDERS,
      },
      {
        id: 'p3-s2',
        workoutLabel: 'Upper Body Pump',
        kcal: '2,150 kcal',
        description: 'Shoulders, chest and arms finisher session',
        images: CHEST,
      },
      {
        id: 'p3-s3',
        workoutLabel: 'Evening Lift',
        kcal: '2,280 kcal',
        description: 'Balanced strength block to close the day',
        images: BICEPS,
      },
    ],
  },
];
