import type { LucideIcon } from 'lucide-react-native';
import {
  Activity,
  Bike,
  Dumbbell,
  Footprints,
  Home,
  MoreHorizontal,
  Music,
  PersonStanding,
  Target,
  Users,
  Waves,
  Zap,
} from 'lucide-react-native';
import type { ActivityId } from '@/src/types/onboarding';

export type ActivityOption = {
  id: ActivityId;
  label: string;
  Icon: LucideIcon;
};

/**
 * Ordered for tight wrap packing:
 * short chips fill rows first so gaps after Walking / Swimming stay filled.
 */
export const ACTIVITY_OPTIONS: ActivityOption[] = [
  { id: 'running', label: 'Running', Icon: PersonStanding },
  { id: 'walking', label: 'Walking', Icon: Footprints },
  { id: 'cycling', label: 'Cycling', Icon: Bike },
  { id: 'yoga', label: 'Yoga', Icon: Activity },
  { id: 'pilates', label: 'Pilates', Icon: Activity },
  { id: 'hiit', label: 'HIIT', Icon: Zap },
  { id: 'weightlifting', label: 'Weightlifting', Icon: Dumbbell },
  { id: 'swimming', label: 'Swimming', Icon: Waves },
  { id: 'dance', label: 'Dance', Icon: Music },
  { id: 'boot_camp', label: 'Boot Camp', Icon: Target },
  { id: 'other', label: 'Other', Icon: MoreHorizontal },
  { id: 'home_workouts', label: 'Home Workouts', Icon: Home },
  { id: 'community_workouts', label: 'Community Workouts', Icon: Users },
];
