import type { ImageSource } from 'expo-image';

export type GoalSummaryCopy = {
  label: string;
  title: string;
  description: string;
  image: ImageSource;
};

export type SummaryWorkoutItem = {
  id: string;
  title: string;
  description: string;
  image: ImageSource;
};

export const GOAL_SUMMARY: GoalSummaryCopy = {
  label: 'Fitness Goal',
  title: 'Increase Endurance',
  description: 'Boost stamina for long-distance or high-energy activities.',
  image: require('../../../../assets/images/summary/endurance.jpg'),
};

export const SUMMARY_WORKOUTS: SummaryWorkoutItem[] = [
  {
    id: 'strength',
    title: 'Strength Training',
    description:
      'Weight lifting builds muscle strength & improves bone density.',
    image: require('../../../../assets/images/summary/strength.jpg'),
  },
  {
    id: 'hiit',
    title: 'HIIT',
    description: 'Boost endurance and burn calories with HIIT workouts.',
    image: require('../../../../assets/images/summary/hiit.jpg'),
  },
  {
    id: 'yoga',
    title: 'Yoga',
    description: 'Yoga increases flexibility and reduces stress.',
    image: require('../../../../assets/images/summary/yoga.jpg'),
  },
  {
    id: 'cardio',
    title: 'Cardio',
    description:
      'Improve heart health and stamina with steady cardio sessions.',
    image: require('../../../../assets/images/summary/cardio.jpg'),
  },
  {
    id: 'pilates',
    title: 'Pilates',
    description:
      'Build core control, posture, and balanced full-body strength.',
    image: require('../../../../assets/images/summary/pilates.jpg'),
  },
  {
    id: 'boxing',
    title: 'Boxing',
    description: 'Sharpen speed, power, and coordination with boxing drills.',
    image: require('../../../../assets/images/summary/boxing.jpg'),
  },
  {
    id: 'stretching',
    title: 'Stretching',
    description: 'Recover faster and stay mobile with guided stretch routines.',
    image: require('../../../../assets/images/summary/stretching.jpg'),
  },
];
