import type { ImageSource } from 'expo-image';
import type { FitnessGoalId } from '@/src/types/onboarding';

export type FitnessGoalOption = {
  id: FitnessGoalId;
  title: string;
  description: string;
  image: ImageSource;
  accessibilityLabel: string;
};

export const FITNESS_GOALS: FitnessGoalOption[] = [
  {
    id: 'lose_weight',
    title: 'Lose Weight',
    description: 'Drop extra pounds with ease',
    image: require('../../../../assets/images/goals/lose-weight-photo.jpg'),
    accessibilityLabel: 'Select lose weight goal',
  },
  {
    id: 'gain_weight',
    title: 'Gain Weight',
    description: 'Build healthy weight with confidence',
    image: require('../../../../assets/images/goals/gain-weight-photo.jpg'),
    accessibilityLabel: 'Select gain weight goal',
  },
  {
    id: 'build_muscle',
    title: 'Build Muscle',
    description: 'Get lean and strong',
    image: require('../../../../assets/images/goals/build-muscle-photo.jpg'),
    accessibilityLabel: 'Select build muscle goal',
  },
  {
    id: 'keep_fit',
    title: 'Keep Fit',
    description: 'Stay in shape and feel great',
    image: require('../../../../assets/images/goals/keep-fit-photo.jpg'),
    accessibilityLabel: 'Select keep fit goal',
  },
];
