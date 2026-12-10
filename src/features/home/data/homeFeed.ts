import type { ImageSource } from 'expo-image';

export type HomeSegment = 'today' | 'progress';

export type MealItem = {
  id: string;
  title: string;
  kcal: number;
  completed: boolean;
  progress: number;
  kind: 'icon' | 'image';
  image?: ImageSource;
};

/** Reference-style meal row for the redesigned home feed. */
export type HomeMealPlanItem = {
  id: string;
  title: string;
  recommendedMin: number;
  recommendedMax: number;
  /** Circular photo thumb (light theme). */
  image: ImageSource;
  /** Transparent cutout for dark theme circles (avoids white studio squares). */
  imageDark: ImageSource;
  completed: boolean;
};

export const CALORIE_GOAL = 2200;
export const CALORIES_REMAINING = 1265;

export const HOME_STATS = {
  eaten: 23,
  burned: 34,
  kcalLeft: 1170,
  /** Fraction of daily goal used (fills the dark arc). */
  progress: 0.42,
} as const;

export const HOME_MACROS = [
  {
    id: 'carbs',
    label: 'Carbs',
    current: 21,
    goal: 477,
  },
  {
    id: 'protein',
    label: 'Protein',
    current: 23,
    goal: 57,
  },
  {
    id: 'fat',
    label: 'Fat',
    current: 20,
    goal: 277,
  },
] as const;

export const HOME_MEAL_PLAN: HomeMealPlanItem[] = [
  {
    id: 'breakfast',
    title: 'Breakfast',
    recommendedMin: 555,
    recommendedMax: 777,
    image: require('../../../../assets/images/home/meal-breakfast.jpg'),
    imageDark: require('../../../../assets/images/home/meal-breakfast.png'),
    completed: false,
  },
  {
    id: 'lunch',
    title: 'Lunch',
    recommendedMin: 253,
    recommendedMax: 776,
    image: require('../../../../assets/images/home/meal-lunch.jpg'),
    imageDark: require('../../../../assets/images/home/meal-lunch.png'),
    completed: false,
  },
  {
    id: 'dinner',
    title: 'Dinner',
    recommendedMin: 655,
    recommendedMax: 578,
    image: require('../../../../assets/images/home/meal-dinner.jpg'),
    imageDark: require('../../../../assets/images/home/meal-dinner.png'),
    completed: false,
  },
  {
    id: 'snack',
    title: 'Snack',
    recommendedMin: 120,
    recommendedMax: 280,
    image: require('../../../../assets/images/home/meal-snack.jpg'),
    imageDark: require('../../../../assets/images/home/meal-snack.png'),
    completed: false,
  },
];

export const MACROS = [
  {
    id: 'protein',
    label: 'Protein',
    current: 42,
    goal: 77,
    icon: require('../../../../assets/images/home/macro-protein.jpg'),
  },
  {
    id: 'carb',
    label: 'Crab',
    current: 80,
    goal: 250,
    icon: require('../../../../assets/images/home/macro-carb.jpg'),
  },
  {
    id: 'fat',
    label: 'Fat',
    current: 35,
    goal: 44,
    icon: require('../../../../assets/images/home/macro-fat.jpg'),
  },
] as const;

export const INITIAL_MEALS: MealItem[] = [
  {
    id: 'breakfast',
    title: 'Breakfast',
    kcal: 440,
    completed: false,
    progress: 0.35,
    kind: 'icon',
  },
  {
    id: 'vegetable',
    title: 'Vegetable',
    kcal: 320,
    completed: true,
    progress: 1,
    kind: 'image',
    image: require('../../../../assets/images/home/vegetable-salad.jpg'),
  },
  {
    id: 'lunch',
    title: 'Lunch',
    kcal: 560,
    completed: false,
    progress: 0.2,
    kind: 'icon',
  },
  {
    id: 'snack',
    title: 'Snack',
    kcal: 180,
    completed: false,
    progress: 0.1,
    kind: 'icon',
  },
  {
    id: 'dinner',
    title: 'Dinner',
    kcal: 620,
    completed: false,
    progress: 0.15,
    kind: 'icon',
  },
];
