import type { ImageSource } from 'expo-image';

export type MealStatus = 'done' | 'pending' | 'upcoming';

export type MealType = 'snack' | 'breakfast' | 'lunch' | 'dinner' | 'dessert';

export type TimelineMeal = {
  id: string;
  /** 24h hour the meal card is pinned to. */
  hour: number;
  title: string;
  kcal: number;
  carbs: number;
  protein: number;
  fat: number;
  icon: ImageSource;
  status: MealStatus;
  /** Set for meals the user added themselves. */
  custom?: { type: MealType };
};

/** Persisted shape of a user-added meal. */
export type CustomMealEntry = {
  id: string;
  dateKey: string;
  hour: number;
  type: MealType;
  title: string;
  kcal: number;
  carbs: number;
  protein: number;
  fat: number;
};

export type MealSection = {
  key: 'breakfast' | 'lunch' | 'dinner' | 'post-dinner';
  label: string;
  targetKcal: number;
  /** Inclusive hour range rendered as time tags. */
  startHour: number;
  endHour: number;
  meals: TimelineMeal[];
};

const ICONS = {
  oatmeal: require('../../../../assets/images/meals/oatmeal.png'),
  salmon: require('../../../../assets/images/meals/salmon.png'),
  chicken: require('../../../../assets/images/meals/chicken.png'),
  yogurt: require('../../../../assets/images/meals/yogurt.png'),
  snack: require('../../../../assets/images/home/meal-snack-dark.png'),
};

export const MEAL_TYPES: { key: MealType; label: string; icon: ImageSource }[] =
  [
    { key: 'snack', label: 'Snack', icon: ICONS.snack },
    { key: 'breakfast', label: 'Breakfast', icon: ICONS.oatmeal },
    { key: 'lunch', label: 'Lunch', icon: ICONS.salmon },
    { key: 'dinner', label: 'Dinner', icon: ICONS.chicken },
    { key: 'dessert', label: 'Dessert', icon: ICONS.yogurt },
  ];

/** Hours a user can log a meal at — matches the rendered timeline. */
export const TIMELINE_START_HOUR = 6;
export const TIMELINE_END_HOUR = 22;

export function dateKeyOf(date: Date) {
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function statusFor(date: Date, hour: number): MealStatus {
  const today = startOfDay(new Date()).getTime();
  const day = startOfDay(date).getTime();
  if (day < today) return 'done';
  if (day > today) return 'upcoming';
  const nowHour = new Date().getHours();
  if (hour + 1 <= nowHour) return 'done';
  if (hour <= nowHour + 2) return 'pending';
  return 'upcoming';
}

/** Small deterministic variation so each date shows slightly different numbers. */
function vary(base: number, date: Date, spread: number) {
  const seed = (date.getDate() * 31 + date.getMonth() * 7) % 9;
  return base + Math.round(((seed - 4) / 4) * spread);
}

export function getMealSections(
  date: Date,
  custom: CustomMealEntry[] = [],
): MealSection[] {
  const base: MealSection[] = [
    {
      key: 'breakfast',
      label: 'Breakfast',
      targetKcal: 386,
      startHour: 6,
      endHour: 11,
      meals: [
        {
          id: 'oatmeal',
          hour: 8,
          title: 'Oatmeal with Berries and Almonds',
          kcal: vary(300, date, 20),
          carbs: vary(10, date, 2),
          protein: vary(8, date, 2),
          fat: vary(45, date, 4),
          icon: ICONS.oatmeal,
          status: statusFor(date, 8),
        },
      ],
    },
    {
      key: 'lunch',
      label: 'Lunch',
      targetKcal: 386,
      startHour: 12,
      endHour: 16,
      meals: [
        {
          id: 'salmon',
          hour: 14,
          title: 'Grilled Salmon with Brown Rice and Broccoli',
          kcal: vary(500, date, 30),
          carbs: vary(42, date, 4),
          protein: vary(34, date, 3),
          fat: vary(18, date, 2),
          icon: ICONS.salmon,
          status: statusFor(date, 14),
        },
      ],
    },
    {
      key: 'dinner',
      label: 'Dinner',
      targetKcal: 420,
      startHour: 17,
      endHour: 20,
      meals: [
        {
          id: 'chicken',
          hour: 19,
          title: 'Grilled Chicken with Green Salad',
          kcal: vary(420, date, 25),
          carbs: vary(12, date, 2),
          protein: vary(38, date, 3),
          fat: vary(16, date, 2),
          icon: ICONS.chicken,
          status: statusFor(date, 19),
        },
      ],
    },
    {
      key: 'post-dinner',
      label: 'Post Dinner',
      targetKcal: 180,
      startHour: 21,
      endHour: 22,
      meals: [
        {
          id: 'yogurt',
          hour: 21,
          title: 'Greek Yogurt with Honey and Blueberries',
          kcal: vary(160, date, 15),
          carbs: vary(18, date, 2),
          protein: vary(12, date, 2),
          fat: vary(4, date, 1),
          icon: ICONS.yogurt,
          status: statusFor(date, 21),
        },
      ],
    },
  ];

  const key = dateKeyOf(date);
  for (const entry of custom) {
    if (entry.dateKey !== key) continue;
    const section = base.find(
      (s) => entry.hour >= s.startHour && entry.hour <= s.endHour,
    );
    if (!section) continue;
    section.meals.push({
      id: entry.id,
      hour: entry.hour,
      title: entry.title,
      kcal: entry.kcal,
      carbs: entry.carbs,
      protein: entry.protein,
      fat: entry.fat,
      icon: mealTypeIcon(entry.type),
      status: statusFor(date, entry.hour),
      custom: { type: entry.type },
    });
  }

  return base;
}

export function mealTypeIcon(type: MealType): ImageSource {
  return MEAL_TYPES.find((t) => t.key === type)?.icon ?? ICONS.snack;
}

export function mealTypeLabel(type: MealType) {
  return MEAL_TYPES.find((t) => t.key === type)?.label ?? 'Meal';
}

export function formatHour(hour: number) {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${suffix}`;
}
