import type {
  ImageContentFit,
  ImageContentPosition,
  ImageSource,
} from 'expo-image';

export type WorkoutWeekId = 'week1' | 'week2' | 'week3' | 'week4';

export type WorkoutThemeImages = {
  dark: ImageSource;
  light: ImageSource;
  position?: ImageContentPosition;
  /** Contain keeps the full shoulder press and bench inside the short card. */
  fit?: ImageContentFit;
};

export type WorkoutPlanItem = {
  id: string;
  dayLabel: string;
  title: string;
  category?: string;
  durationMin?: number;
  caloriesKcal?: number;
  /** Theme-matched All Set–style athlete art (dark / light card surfaces). */
  images: WorkoutThemeImages;
  recovery?: boolean;
};

export const WORKOUT_WEEKS: { id: WorkoutWeekId; label: string }[] = [
  { id: 'week1', label: 'Week 1' },
  { id: 'week2', label: 'Week 2' },
  { id: 'week3', label: 'Week 3' },
  { id: 'week4', label: 'Week 4' },
];

const CHEST: WorkoutThemeImages = {
  dark: require('../../../../assets/images/workout/day1-chest.jpg'),
  light: require('../../../../assets/images/workout/day1-chest-lt.jpg'),
};
const RECOVERY: WorkoutThemeImages = {
  dark: require('../../../../assets/images/workout/day2-recovery.jpg'),
  light: require('../../../../assets/images/workout/day2-recovery-lt.jpg'),
};
const BICEPS: WorkoutThemeImages = {
  dark: require('../../../../assets/images/workout/day3-biceps.jpg'),
  light: require('../../../../assets/images/workout/day3-biceps-lt.jpg'),
};
const LEGS: WorkoutThemeImages = {
  dark: require('../../../../assets/images/workout/day4-legs.jpg'),
  light: require('../../../../assets/images/workout/day4-legs-lt.jpg'),
};
/** Seated dumbbell shoulder press on the bench, full figure on the right. */
const SHOULDERS: WorkoutThemeImages = {
  dark: require('../../../../assets/images/workout/day5-shoulder-card.jpg'),
  light: require('../../../../assets/images/workout/day5-shoulder-card-lt.jpg'),
  fit: 'contain',
};
const CARDIO: WorkoutThemeImages = {
  dark: require('../../../../assets/images/workout/day6-cardio.jpg'),
  light: require('../../../../assets/images/workout/day6-cardio-lt.jpg'),
};

export const WORKOUT_PLAN_BY_WEEK: Record<WorkoutWeekId, WorkoutPlanItem[]> = {
  week1: [
    {
      id: 'w1-d1',
      dayLabel: 'Day 1',
      title: 'Chest',
      category: 'STRENGTH TRAINING',
      durationMin: 45,
      caloriesKcal: 550,
      images: CHEST,
    },
    {
      id: 'w1-d2',
      dayLabel: 'Day 2',
      title: 'Recovery',
      images: RECOVERY,
      recovery: true,
    },
    {
      id: 'w1-d3',
      dayLabel: 'Day 3',
      title: 'Biceps',
      category: 'STRENGTH TRAINING',
      durationMin: 45,
      caloriesKcal: 550,
      images: BICEPS,
    },
    {
      id: 'w1-d4',
      dayLabel: 'Day 4',
      title: 'Legs',
      category: 'STRENGTH TRAINING',
      durationMin: 50,
      caloriesKcal: 620,
      images: LEGS,
    },
    {
      id: 'w1-d5',
      dayLabel: 'Day 5',
      title: 'Shoulders',
      category: 'STRENGTH TRAINING',
      durationMin: 40,
      caloriesKcal: 480,
      images: SHOULDERS,
    },
    {
      id: 'w1-d6',
      dayLabel: 'Day 6',
      title: 'HIIT Cardio',
      category: 'CARDIO',
      durationMin: 30,
      caloriesKcal: 400,
      images: CARDIO,
    },
    {
      id: 'w1-d7',
      dayLabel: 'Day 7',
      title: 'Recovery',
      images: RECOVERY,
      recovery: true,
    },
  ],
  week2: [
    {
      id: 'w2-d1',
      dayLabel: 'Day 1',
      title: 'Shoulders',
      category: 'STRENGTH TRAINING',
      durationMin: 45,
      caloriesKcal: 520,
      images: SHOULDERS,
    },
    {
      id: 'w2-d2',
      dayLabel: 'Day 2',
      title: 'Recovery',
      images: RECOVERY,
      recovery: true,
    },
    {
      id: 'w2-d3',
      dayLabel: 'Day 3',
      title: 'Legs',
      category: 'STRENGTH TRAINING',
      durationMin: 50,
      caloriesKcal: 640,
      images: LEGS,
    },
    {
      id: 'w2-d4',
      dayLabel: 'Day 4',
      title: 'Chest',
      category: 'STRENGTH TRAINING',
      durationMin: 45,
      caloriesKcal: 550,
      images: CHEST,
    },
    {
      id: 'w2-d5',
      dayLabel: 'Day 5',
      title: 'HIIT Cardio',
      category: 'CARDIO',
      durationMin: 35,
      caloriesKcal: 450,
      images: CARDIO,
    },
    {
      id: 'w2-d6',
      dayLabel: 'Day 6',
      title: 'Biceps',
      category: 'STRENGTH TRAINING',
      durationMin: 40,
      caloriesKcal: 500,
      images: BICEPS,
    },
    {
      id: 'w2-d7',
      dayLabel: 'Day 7',
      title: 'Recovery',
      images: RECOVERY,
      recovery: true,
    },
  ],
  week3: [
    {
      id: 'w3-d1',
      dayLabel: 'Day 1',
      title: 'Legs',
      category: 'STRENGTH TRAINING',
      durationMin: 55,
      caloriesKcal: 680,
      images: LEGS,
    },
    {
      id: 'w3-d2',
      dayLabel: 'Day 2',
      title: 'Recovery',
      images: RECOVERY,
      recovery: true,
    },
    {
      id: 'w3-d3',
      dayLabel: 'Day 3',
      title: 'Shoulders',
      category: 'STRENGTH TRAINING',
      durationMin: 45,
      caloriesKcal: 530,
      images: SHOULDERS,
    },
    {
      id: 'w3-d4',
      dayLabel: 'Day 4',
      title: 'HIIT Cardio',
      category: 'CARDIO',
      durationMin: 30,
      caloriesKcal: 420,
      images: CARDIO,
    },
    {
      id: 'w3-d5',
      dayLabel: 'Day 5',
      title: 'Chest',
      category: 'STRENGTH TRAINING',
      durationMin: 45,
      caloriesKcal: 560,
      images: CHEST,
    },
    {
      id: 'w3-d6',
      dayLabel: 'Day 6',
      title: 'Biceps',
      category: 'STRENGTH TRAINING',
      durationMin: 40,
      caloriesKcal: 510,
      images: BICEPS,
    },
    {
      id: 'w3-d7',
      dayLabel: 'Day 7',
      title: 'Recovery',
      images: RECOVERY,
      recovery: true,
    },
  ],
  week4: [
    {
      id: 'w4-d1',
      dayLabel: 'Day 1',
      title: 'Biceps',
      category: 'STRENGTH TRAINING',
      durationMin: 50,
      caloriesKcal: 590,
      images: BICEPS,
    },
    {
      id: 'w4-d2',
      dayLabel: 'Day 2',
      title: 'Recovery',
      images: RECOVERY,
      recovery: true,
    },
    {
      id: 'w4-d3',
      dayLabel: 'Day 3',
      title: 'HIIT Cardio',
      category: 'CARDIO',
      durationMin: 40,
      caloriesKcal: 500,
      images: CARDIO,
    },
    {
      id: 'w4-d4',
      dayLabel: 'Day 4',
      title: 'Legs',
      category: 'STRENGTH TRAINING',
      durationMin: 55,
      caloriesKcal: 700,
      images: LEGS,
    },
    {
      id: 'w4-d5',
      dayLabel: 'Day 5',
      title: 'Shoulders',
      category: 'STRENGTH TRAINING',
      durationMin: 45,
      caloriesKcal: 540,
      images: SHOULDERS,
    },
    {
      id: 'w4-d6',
      dayLabel: 'Day 6',
      title: 'Chest',
      category: 'STRENGTH TRAINING',
      durationMin: 45,
      caloriesKcal: 550,
      images: CHEST,
    },
    {
      id: 'w4-d7',
      dayLabel: 'Day 7',
      title: 'Recovery',
      images: RECOVERY,
      recovery: true,
    },
  ],
};
