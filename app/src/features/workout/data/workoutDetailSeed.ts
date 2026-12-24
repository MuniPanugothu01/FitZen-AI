import type { ImageSource } from 'expo-image';
import {
  WORKOUT_PLAN_BY_WEEK,
  type WorkoutPlanItem,
  type WorkoutWeekId,
} from '@/src/features/workout/data/workoutPlanSeed';

export type WorkoutVariation = {
  id: string;
  title: string;
  sets: number;
  level: string;
  image: ImageSource;
  video?: number;
  caloriesKcal?: number;
  reps?: number;
  weightKg?: number;
  restSec?: number;
};

export type WorkoutDetailContent = {
  description: string;
  typeLabel: string;
  hero?: ImageSource;
  variations: WorkoutVariation[];
};

const IMG = {
  hammer: require('../../../../assets/images/workout/variations/hammer-curls.jpg'),
  cable: require('../../../../assets/images/workout/variations/cable-extensions.jpg'),
  concentration: require('../../../../assets/images/workout/variations/concentration-curls.jpg'),
  chestFly: require('../../../../assets/images/workout/variations/chest-fly.jpg'),
  shoulder: require('../../../../assets/images/workout/variations/shoulder-press.jpg'),
  heroBiceps: require('../../../../assets/images/workout/hero-biceps-wide.jpg'),
  legs: require('../../../../assets/images/workout/day4-legs-lt.jpg'),
  cardio: require('../../../../assets/images/workout/day6-cardio-lt.jpg'),
  recovery: require('../../../../assets/images/workout/day2-recovery-lt.jpg'),
  chest: require('../../../../assets/images/workout/day1-chest-v3-lt.jpg'),
  benchPressVideo: require('../../../../assets/images/workout/variations/bench-press.mp4'),
};

function v(
  partial: WorkoutVariation,
): WorkoutVariation {
  return {
    caloriesKcal: 450,
    reps: 15,
    weightKg: 10,
    restSec: 60,
    ...partial,
  };
}

const DETAIL_BY_TITLE: Record<string, WorkoutDetailContent> = {
  Biceps: {
    description:
      'In this section, we will focus on training on the biceps (upper and lower) with intermediate training intensity.',
    typeLabel: 'Strength Training',
    hero: IMG.heroBiceps,
    variations: [
      v({
        id: 'hammer-curls',
        title: 'Hammer curls',
        sets: 3,
        level: 'Intermediate',
        image: IMG.hammer,
        caloriesKcal: 450,
      }),
      v({
        id: 'cable-extensions',
        title: 'Cable extensions',
        sets: 6,
        level: 'Intermediate',
        image: IMG.cable,
        caloriesKcal: 420,
        reps: 12,
      }),
      v({
        id: 'concentration-curls',
        title: 'Concentration curls',
        sets: 4,
        level: 'Intermediate',
        image: IMG.concentration,
        caloriesKcal: 400,
      }),
    ],
  },
  Chest: {
    description:
      'In this section, we will focus on training the chest with intermediate pressing and fly variations.',
    typeLabel: 'Strength Training',
    variations: [
      v({
        id: 'bench-press',
        title: 'Bench Press',
        sets: 3,
        level: 'Intermediate',
        image: IMG.chest,
        video: IMG.benchPressVideo,
        caloriesKcal: 480,
        reps: 20,
        weightKg: 40,
      }),
      v({
        id: 'dumbbell-press',
        title: 'Dumbbell press',
        sets: 4,
        level: 'Intermediate',
        image: IMG.chest,
        caloriesKcal: 480,
        weightKg: 20,
      }),
      v({
        id: 'chest-fly',
        title: 'Chest fly',
        sets: 3,
        level: 'Intermediate',
        image: IMG.chestFly,
        caloriesKcal: 400,
        weightKg: 12,
      }),
      v({
        id: 'cable-crossover',
        title: 'Cable crossover',
        sets: 3,
        level: 'Intermediate',
        image: IMG.cable,
        caloriesKcal: 390,
      }),
    ],
  },
  Shoulders: {
    description:
      'In this section, we will focus on training the shoulders with intermediate pressing and raise variations.',
    typeLabel: 'Strength Training',
    variations: [
      v({
        id: 'shoulder-press',
        title: 'Dumbbell shoulder press',
        sets: 4,
        level: 'Intermediate',
        image: IMG.shoulder,
        caloriesKcal: 460,
        weightKg: 12,
      }),
      v({
        id: 'lateral-raises',
        title: 'Lateral raises',
        sets: 3,
        level: 'Intermediate',
        image: IMG.hammer,
        caloriesKcal: 350,
        weightKg: 8,
      }),
      v({
        id: 'front-raises',
        title: 'Front raises',
        sets: 3,
        level: 'Beginner',
        image: IMG.concentration,
        caloriesKcal: 320,
        weightKg: 6,
      }),
    ],
  },
  Legs: {
    description:
      'In this section, we will focus on training the legs with intermediate strength and mobility intensity.',
    typeLabel: 'Strength Training',
    variations: [
      v({
        id: 'dumbbell-lunges',
        title: 'Dumbbell lunges',
        sets: 4,
        level: 'Intermediate',
        image: IMG.legs,
        caloriesKcal: 520,
        weightKg: 16,
        reps: 12,
      }),
      v({
        id: 'goblet-squats',
        title: 'Goblet squats',
        sets: 4,
        level: 'Intermediate',
        image: IMG.legs,
        caloriesKcal: 500,
        weightKg: 20,
        reps: 12,
      }),
      v({
        id: 'romanian-deadlift',
        title: 'Romanian deadlift',
        sets: 3,
        level: 'Intermediate',
        image: IMG.hammer,
        caloriesKcal: 480,
        weightKg: 30,
        reps: 10,
      }),
    ],
  },
  'HIIT Cardio': {
    description:
      'In this section, we will focus on high-intensity cardio intervals to boost endurance and calorie burn.',
    typeLabel: 'Cardio',
    variations: [
      v({
        id: 'sprint-intervals',
        title: 'Sprint intervals',
        sets: 6,
        level: 'Intermediate',
        image: IMG.cardio,
        caloriesKcal: 500,
        reps: 20,
        weightKg: 0,
      }),
      v({
        id: 'jump-squats',
        title: 'Jump squats',
        sets: 4,
        level: 'Intermediate',
        image: IMG.legs,
        caloriesKcal: 450,
        reps: 15,
        weightKg: 0,
      }),
      v({
        id: 'burpees',
        title: 'Burpees',
        sets: 3,
        level: 'Advanced',
        image: IMG.cardio,
        caloriesKcal: 480,
        reps: 12,
        weightKg: 0,
      }),
    ],
  },
  Recovery: {
    description:
      'In this section, we will focus on recovery, mobility, and light stretching for active rest.',
    typeLabel: 'Recovery',
    variations: [
      v({
        id: 'full-body-stretch',
        title: 'Full body stretch',
        sets: 2,
        level: 'Beginner',
        image: IMG.recovery,
        caloriesKcal: 120,
        reps: 10,
        weightKg: 0,
      }),
      v({
        id: 'yoga-flow',
        title: 'Yoga flow',
        sets: 1,
        level: 'Beginner',
        image: IMG.recovery,
        caloriesKcal: 150,
        reps: 1,
        weightKg: 0,
      }),
      v({
        id: 'foam-roll',
        title: 'Foam rolling',
        sets: 2,
        level: 'Beginner',
        image: IMG.concentration,
        caloriesKcal: 100,
        reps: 8,
        weightKg: 0,
      }),
    ],
  },
};

const FALLBACK: WorkoutDetailContent = DETAIL_BY_TITLE.Biceps;

/** User-created workouts appended under the variation list. */
const customVariations: WorkoutVariation[] = [];

const FOCUS_IMAGE: Record<string, ImageSource> = {
  Biceps: IMG.hammer,
  Chest: IMG.chest,
  Shoulders: IMG.shoulder,
  Legs: IMG.legs,
  Cardio: IMG.cardio,
  'HIIT Cardio': IMG.cardio,
  Recovery: IMG.recovery,
  'Full Body': IMG.concentration,
};

export function findWorkoutPlanItem(id: string): WorkoutPlanItem | undefined {
  for (const week of Object.keys(WORKOUT_PLAN_BY_WEEK) as WorkoutWeekId[]) {
    const match = WORKOUT_PLAN_BY_WEEK[week].find((item) => item.id === id);
    if (match) return match;
  }
  return undefined;
}

export function getWorkoutDetailContent(title: string): WorkoutDetailContent {
  return DETAIL_BY_TITLE[title] ?? FALLBACK;
}

export function findWorkoutVariation(
  variationId: string,
): WorkoutVariation | undefined {
  const custom = customVariations.find((item) => item.id === variationId);
  if (custom) return custom;

  for (const detail of Object.values(DETAIL_BY_TITLE)) {
    const match = detail.variations.find((item) => item.id === variationId);
    if (match) return match;
  }
  return undefined;
}

export function createCustomVariation(input: {
  name: string;
  focus: string;
  durationMin: string;
  level: string;
  calories: string;
}): WorkoutVariation {
  const duration = Number.parseInt(input.durationMin, 10);
  const calories = Number.parseInt(input.calories, 10);
  const sets = Number.isFinite(duration)
    ? Math.max(2, Math.min(6, Math.round(duration / 15)))
    : 3;

  const variation = v({
    id: `custom-${Date.now()}`,
    title: input.name,
    sets,
    level: input.level,
    image: FOCUS_IMAGE[input.focus] ?? IMG.concentration,
    caloriesKcal: Number.isFinite(calories) ? calories : 450,
    reps: 12,
    weightKg: 10,
  });

  customVariations.unshift(variation);
  return variation;
}

export function formatRestLabel(restSec = 60): string {
  const mins = Math.floor(restSec / 60);
  const secs = restSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')} REST`;
}
