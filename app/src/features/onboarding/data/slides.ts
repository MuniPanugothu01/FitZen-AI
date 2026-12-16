import type { ImageSource } from 'expo-image';

export type OnboardingSlideKind = 'photo' | 'journey';

export type OnboardingSlideData = {
  id: string;
  kind: OnboardingSlideKind;
  title: string;
  description: string;
  image?: ImageSource;
  accessibilityLabel: string;
  contentPosition?: { left?: string; top?: string };
};

/**
 * Intro carousel — 3 screens.
 * Slide 3 is Journey (replaces former “Eat Smarter, Feel Better”).
 */
export const ONBOARDING_SLIDES: OnboardingSlideData[] = [
  {
    id: 'welcome',
    kind: 'photo',
    title: 'Start Your Fitness Journey',
    description:
      'Begin your transformation today with guided workouts and daily motivation.',
    image: require('../../../../assets/images/welcome-fitness-hero.jpg'),
    accessibilityLabel: 'Woman in teal workout wear tying her sneakers',
    contentPosition: { top: '50%', left: '50%' },
  },
  {
    id: 'workouts',
    kind: 'photo',
    title: 'Workouts Made For You',
    description:
      'Smart training plans that adapt to your goals, schedule, and energy every day.',
    image: require('../../../../assets/images/onboarding-hero-2.jpg'),
    accessibilityLabel: 'Woman outdoors ready for an active morning walk',
    contentPosition: { top: '50%', left: '50%' },
  },
  {
    id: 'journey',
    kind: 'journey',
    title: 'Start your journey',
    description: 'Track your performance and build lasting habits.',
    accessibilityLabel: 'Athlete running with fitness metrics',
  },
];
