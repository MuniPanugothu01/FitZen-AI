import type { MealType } from '@/src/features/nutrition/data/mealsTimelineSeed';

export type ScanResult = {
  title: string;
  portion: string;
  kcal: number;
  carbs: number;
  protein: number;
  fat: number;
  confidence: number;
};

/** Sample detections per scan mode until a recognition API is connected. */
export const SCAN_RESULTS: Record<
  'food' | 'qr' | 'label' | 'nutrition',
  ScanResult
> = {
  food: {
    title: 'Grilled Chicken with Rice and Salad',
    portion: '1 plate · ~380 g',
    kcal: 520,
    carbs: 48,
    protein: 42,
    fat: 14,
    confidence: 94,
  },
  qr: {
    title: 'Chocolate Protein Bar',
    portion: '1 bar · 60 g',
    kcal: 210,
    carbs: 22,
    protein: 20,
    fat: 7,
    confidence: 99,
  },
  label: {
    title: 'Greek Yogurt, Plain',
    portion: '1 cup · 170 g',
    kcal: 150,
    carbs: 8,
    protein: 17,
    fat: 4,
    confidence: 97,
  },
  nutrition: {
    title: 'Granola Cereal',
    portion: '1 serving · 45 g',
    kcal: 190,
    carbs: 30,
    protein: 5,
    fat: 6,
    confidence: 96,
  },
};

/** Picks a sensible meal type for the time of day. */
export function mealTypeForHour(hour: number): MealType {
  if (hour < 11) return 'breakfast';
  if (hour < 16) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}
