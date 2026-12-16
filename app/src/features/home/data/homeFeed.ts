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
    image: require('../../../../assets/images/home/meal-breakfast.jpg'),
    imageDark: require('../../../../assets/images/home/meal-breakfast.png'),
  },
  {
    id: 'lunch',
    title: 'Lunch',
    image: require('../../../../assets/images/home/meal-lunch.jpg'),
    imageDark: require('../../../../assets/images/home/meal-lunch.png'),
  },
  {
    id: 'dinner',
    title: 'Dinner',
    image: require('../../../../assets/images/home/meal-dinner.jpg'),
    imageDark: require('../../../../assets/images/home/meal-dinner.png'),
  },
  {
    id: 'snack',
    title: 'Snack',
    image: require('../../../../assets/images/home/meal-snack.jpg'),
    imageDark: require('../../../../assets/images/home/meal-snack.png'),
  },
];
