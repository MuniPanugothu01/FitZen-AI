import type { ImageSource } from 'expo-image';
import type { GenderId } from '@/src/types/onboarding';

export type GenderCarouselSlide = {
  id: string;
  title: string;
  image: ImageSource;
  accessibilityLabel: string;
};

export type GenderOption = {
  id: GenderId;
  label: string;
  accessibilityLabel: string;
};

export const GENDER_CAROUSEL_SLIDES: GenderCarouselSlide[] = [
  {
    id: 'intensity',
    title: 'Intensity',
    image: require('@/assets/images/gender/intensity.jpg'),
    accessibilityLabel: 'High intensity training photo',
  },
  {
    id: 'kickboxing',
    title: 'Kick Boxing',
    image: require('@/assets/images/gender/kickboxing.jpg'),
    accessibilityLabel: 'Kick boxing training photo',
  },
  {
    id: 'weightlifting',
    title: 'Weightlift',
    image: require('@/assets/images/gender/weightlifting.jpg'),
    accessibilityLabel: 'Weightlifting training photo',
  },
];

export const GENDER_OPTIONS: GenderOption[] = [
  {
    id: 'male',
    label: 'Male',
    accessibilityLabel: 'Select male',
  },
  {
    id: 'female',
    label: 'Female',
    accessibilityLabel: 'Select female',
  },
  {
    id: 'not_defined',
    label: 'Not Define',
    accessibilityLabel: 'Prefer not to define gender',
  },
];
