import type { TimedReminderKind } from '@/src/features/reminders/data/timedReminderPrefs';

export type TimedReminderCopy = {
  title: string;
  heading: string;
  sub: string;
};

export const TIMED_REMINDER_COPY: Record<TimedReminderKind, TimedReminderCopy> = {
  walk: {
    title: 'Walk Reminder',
    heading: 'Get reminded to walk',
    sub: 'Walk reminders help you increase your daily step count. They help you burn calories even on the busiest of days.',
  },
  workout: {
    title: 'Workout Reminder',
    heading: 'Get reminded to workout',
    sub: 'Workout reminders help you stay consistent with your fitness goals. They help you show up even on the busiest of days.',
  },
};
