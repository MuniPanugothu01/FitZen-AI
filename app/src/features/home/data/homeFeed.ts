import type { ImageSource } from 'expo-image';

/**
 * A meal slot on Home. Slots are entry points to logging, not records: no
 * calories or completion are shown until meal logging is backed by a service.
 */
export type HomeMealSlot = {
  id: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  title: string;
  /** Circular photo thumb (light theme). */
  image: ImageSource;
  /** Transparent cutout for dark theme circles (avoids white studio squares). */
  imageDark: ImageSource;
};

export const HOME_MEAL_SLOTS: HomeMealSlot[] = [
  {
    id: 'breakfast',
    title: 'Breakfast',
    image: require('../../../../assets/images/home/meal-breakfast-light.jpg'),
    imageDark: require('../../../../assets/images/home/meal-breakfast-dark.png'),
  },
  {
    id: 'lunch',
    title: 'Lunch',
    image: require('../../../../assets/images/home/meal-lunch-light.jpg'),
    imageDark: require('../../../../assets/images/home/meal-lunch-dark.png'),
  },
  {
    id: 'dinner',
    title: 'Dinner',
    image: require('../../../../assets/images/home/meal-dinner-light.jpg'),
    imageDark: require('../../../../assets/images/home/meal-dinner-dark.png'),
  },
  {
    id: 'snack',
    title: 'Snack',
    image: require('../../../../assets/images/home/meal-snack-light.jpg'),
    imageDark: require('../../../../assets/images/home/meal-snack-dark.png'),
  },
];
