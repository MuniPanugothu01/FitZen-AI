export type DayKey = 'Su' | 'Mo' | 'Tu' | 'We' | 'Th' | 'Fr' | 'Sa';

export type StreakDay = {
  key: DayKey;
  completed: boolean;
  active: boolean;
};

export type RangeKey = '90d' | '6m' | '1y' | 'all' | 'gallery';

export type ProgressGalleryItem = {
  id: string;
  title: string;
  /** Relative height factor for Pinterest masonry (1 = base). */
  heightRatio: number;
  image: number;
};

export const STREAK_DAYS: StreakDay[] = [
  { key: 'Su', completed: false, active: false },
  { key: 'Mo', completed: true, active: true },
  { key: 'Tu', completed: false, active: false },
  { key: 'We', completed: false, active: false },
  { key: 'Th', completed: false, active: false },
  { key: 'Fr', completed: false, active: false },
  { key: 'Sa', completed: false, active: false },
];

export const STREAK_COUNT = 1;

export const CURRENT_WEIGHT = 80;
export const GOAL_WEIGHT = 75;

export const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: '90d', label: '90 Days' },
  { key: '6m', label: '6 Months' },
  { key: '1y', label: '1 Year' },
  { key: 'all', label: 'All Time' },
  { key: 'gallery', label: 'Gallery' },
];

/** Pinterest-style progress photos — heightRatio matches real asset aspect (h/w). */
export const PROGRESS_GALLERY: ProgressGalleryItem[] = [
  {
    id: 'g1',
    title: 'Leg day PR',
    heightRatio: 1.333,
    image: require('../../../../assets/images/stats/gallery/squat.jpg'),
  },
  {
    id: 'g2',
    title: 'Morning run',
    heightRatio: 1.333,
    image: require('../../../../assets/images/stats/gallery/run.jpg'),
  },
  {
    id: 'g3',
    title: 'Yoga flow',
    heightRatio: 0.75,
    image: require('../../../../assets/images/stats/gallery/yoga.jpg'),
  },
  {
    id: 'g4',
    title: 'Pull-up set',
    heightRatio: 1.778,
    image: require('../../../../assets/images/stats/gallery/pullup.jpg'),
  },
  {
    id: 'g5',
    title: 'Hydration check',
    heightRatio: 1,
    image: require('../../../../assets/images/stats/gallery/hydrate.jpg'),
  },
  {
    id: 'g6',
    title: 'Deadlift session',
    heightRatio: 0.75,
    image: require('../../../../assets/images/stats/gallery/deadlift.jpg'),
  },
  {
    id: 'g7',
    title: 'Upper body',
    heightRatio: 1.333,
    image: require('../../../../assets/images/workout/day1-chest-v3-lt.jpg'),
  },
  {
    id: 'g8',
    title: 'Cardio burn',
    heightRatio: 1.333,
    image: require('../../../../assets/images/workout/day6-cardio-lt.jpg'),
  },
];

/** Sample weekly weight points for Goal Progress chart (kg). */
export const WEEK_WEIGHTS = [
  { day: 'Sun', value: 76.6 },
  { day: 'Mon', value: 78.2 },
  { day: 'Tue', value: 80 },
  { day: 'Wed', value: 81.1 },
  { day: 'Thu', value: 80.4 },
  { day: 'Fri', value: 79.6 },
  { day: 'Sat', value: 78.3 },
] as const;

export const CHART_Y_TICKS = [82, 80, 78, 76] as const;

/** Compact streak insight card under Goal Progress. */
export const INSIGHT_STREAK = {
  days: 12,
  progress: 0.78,
  caption: 'Keep it up!',
} as const;

export const INSIGHT_DAILY_GOAL = {
  percent: 68,
  caption: 'On track!',
} as const;

export const INSIGHT_AVG_CALORIES = {
  value: 1420,
  delta: 180,
  deltaLabel: 'vs last week',
} as const;

export const INSIGHT_MACRO_BALANCE = [
  { id: 'protein', label: 'Protein', percent: 40, color: '#1B7A4A' },
  { id: 'carbs', label: 'Carbs', percent: 35, color: '#C6F04D' },
  { id: 'fat', label: 'Fat', percent: 25, color: '#F0B429' },
] as const;

export const INSIGHT_BEST_DAY = {
  day: 'Friday',
  kcal: 1820,
  caption: 'Great job!',
} as const;
