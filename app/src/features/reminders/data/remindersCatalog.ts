import type { ComponentType } from 'react';
import {
  HealthLogReminderIcon,
  MealReminderIcon,
  MedicineReminderIcon,
  WalkingReminderIcon,
  WaterReminderIcon,
  WeightReminderIcon,
  WorkoutReminderIcon,
} from '@/src/features/reminders/components/ReminderTypeIcons';

export type ReminderId =
  | 'walking'
  | 'workout'
  | 'meal'
  | 'water'
  | 'weight'
  | 'health_log'
  | 'medicine';

export type ReminderItem = {
  id: ReminderId;
  title: string;
  detail: string;
  Icon: ComponentType<{ size?: number }>;
};

/** Seed list from the reference reminders manage screen. */
export const REMINDER_CATALOG: ReminderItem[] = [
  {
    id: 'walking',
    title: 'Start Walking',
    detail: 'Once at 07:00 PM',
    Icon: WalkingReminderIcon,
  },
  {
    id: 'workout',
    title: 'Start Workout',
    detail: 'Once at 07:30 PM',
    Icon: WorkoutReminderIcon,
  },
  {
    id: 'health_log',
    title: 'Update Health Log',
    detail: 'Every month on 25th',
    Icon: HealthLogReminderIcon,
  },
  {
    id: 'meal',
    title: 'Track Meal',
    detail: '3 Meals, at different times',
    Icon: MealReminderIcon,
  },
  {
    id: 'water',
    title: 'Drink Water',
    detail: '3 times in a day',
    Icon: WaterReminderIcon,
  },
  {
    id: 'weight',
    title: 'Log Weight',
    detail: 'Once a day',
    Icon: WeightReminderIcon,
  },
  {
    id: 'medicine',
    title: 'Medicine',
    detail: 'As prescribed',
    Icon: MedicineReminderIcon,
  },
];

export const DEFAULT_ACTIVE_IDS: ReminderId[] = [
  'walking',
  'workout',
  'health_log',
  'meal',
  'water',
];
