import { useSyncExternalStore } from 'react';

export type NotificationIcon =
  'workout' | 'water' | 'streak' | 'trophy' | 'meal' | 'steps' | 'sleep';

export type AppNotification = {
  id: string;
  section: 'today' | 'week';
  icon: NotificationIcon;
  message: string;
  unread: boolean;
};

let notifications: AppNotification[] = [
  {
    id: 'n1',
    section: 'today',
    icon: 'workout',
    message: "Your Upper Body workout is ready. Let's crush today's session!",
    unread: true,
  },
  {
    id: 'n2',
    section: 'today',
    icon: 'water',
    message:
      "Hydration check! You're just 2 glasses away from today's water goal.",
    unread: true,
  },
  {
    id: 'n3',
    section: 'today',
    icon: 'streak',
    message:
      "🔥 5-day streak! Keep the momentum going and don't break the chain.",
    unread: true,
  },
  {
    id: 'n4',
    section: 'week',
    icon: 'trophy',
    message: 'New personal best! You lifted 80 kg on deadlift this week.',
    unread: true,
  },
  {
    id: 'n5',
    section: 'week',
    icon: 'meal',
    message:
      "Your weekly meal plan is ready. Take a look at today's healthy picks.",
    unread: false,
  },
  {
    id: 'n6',
    section: 'week',
    icon: 'steps',
    message:
      "You walked 52,000 steps this week. That's 12% more than last week!",
    unread: false,
  },
  {
    id: 'n7',
    section: 'week',
    icon: 'sleep',
    message: 'Recovery matters. Aim for 7–8 hours of sleep tonight 😴',
    unread: false,
  },
];

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => notifications;

export function markNotificationRead(id: string) {
  if (!notifications.some((n) => n.id === id && n.unread)) return;
  notifications = notifications.map((n) =>
    n.id === id ? { ...n, unread: false } : n,
  );
  emit();
}

export function removeNotification(id: string) {
  if (!notifications.some((n) => n.id === id)) return;
  notifications = notifications.filter((n) => n.id !== id);
  emit();
}

export function useNotifications() {
  const list = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const unreadCount = list.filter((n) => n.unread).length;
  return { notifications: list, unreadCount };
}
