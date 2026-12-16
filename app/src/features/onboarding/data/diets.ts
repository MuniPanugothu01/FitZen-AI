import type { ImageSource } from 'expo-image';
import type { DietId } from '@/src/types/onboarding';

export type DietOption = {
  id: DietId;
  title: string;
  description: string;
  image: ImageSource;
  includedInFree: boolean;
  accessibilityLabel: string;
};

export const DIET_OPTIONS: DietOption[] = [
  {
    id: 'non_vegetarian',
    title: 'Non-Veg / Everything',
    description: 'You eat a variety of foods, including meat and dairy.',
    image: require('../../../../assets/images/diet/everything.png'),
    includedInFree: true,
    accessibilityLabel: 'Select non-vegetarian diet',
  },
  {
    id: 'eggetarian',
    title: 'Eggetarian',
    description: 'You eat vegetarian food plus eggs, but no meat or fish.',
    image: require('../../../../assets/images/diet/vegetarian.png'),
    includedInFree: true,
    accessibilityLabel: 'Select eggetarian diet',
  },
  {
    id: 'vegetarian',
    title: 'Vegetarian',
    description: 'You eat plant-based foods, dairy and eggs.',
    image: require('../../../../assets/images/diet/vegetarian.png'),
    includedInFree: true,
    accessibilityLabel: 'Select vegetarian diet',
  },
  {
    id: 'vegan',
    title: 'Vegan',
    description: "You don't eat any animal products.",
    image: require('../../../../assets/images/diet/vegan.png'),
    includedInFree: false,
    accessibilityLabel: 'Select vegan diet',
  },
  {
    id: 'pescetarian',
    title: 'Pescetarian',
    description: 'You actually eat vegetarian, but make an exception for fish.',
    image: require('../../../../assets/images/diet/pescetarian.png'),
    includedInFree: false,
    accessibilityLabel: 'Select pescetarian diet',
  },
];
