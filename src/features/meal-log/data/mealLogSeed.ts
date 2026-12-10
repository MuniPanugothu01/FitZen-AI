import type { ImageSource } from 'expo-image';

export type MealLogTab = 'recently' | 'liked' | 'history';
export type MealLogCategory = 'food' | 'meals' | 'recipe';

export type MealNutrientRow = {
  label: string;
  value: string;
  bold?: boolean;
};

export type MealLogFoodItem = {
  id: string;
  name: string;
  portionLabel: string;
  portionDetail: string;
  image: ImageSource;
  macros: {
    carbs: number;
    protein: number;
    fat: number;
  };
  nutrients: MealNutrientRow[];
};

export const MEAL_LOG_INTAKE = {
  caloriesCurrent: 0,
  caloriesGoal: 2200,
  carbsCurrent: 0,
  carbsGoal: 277,
  proteinCurrent: 0,
  proteinGoal: 123,
  fatCurrent: 0,
  fatGoal: 77,
} as const;

export const MEAL_LOG_FOODS: MealLogFoodItem[] = [
  {
    id: 'grilled-chicken-salad',
    name: 'Grilled chicken salad',
    portionLabel: '1 portion (234 g)',
    portionDetail: '1 portion (338 g / 543 Kcal)',
    image: require('../../../../assets/images/home/vegetable-salad.jpg'),
    macros: { carbs: 2, protein: 63, fat: 37 },
    nutrients: [
      { label: 'Carbs', value: '1 g', bold: true },
      { label: 'Fiber', value: '0.5 g' },
      { label: 'Sugar', value: '0.5 g' },
      { label: 'Protein', value: '12.6 g', bold: true },
      { label: 'Fat', value: '55.5 g', bold: true },
    ],
  },
  {
    id: 'tomato-omelette',
    name: 'Tomato Omelette',
    portionLabel: '1 portion (234 g)',
    portionDetail: '1 portion (234 g / 410 Kcal)',
    image: require('../../../../assets/images/home/meal-breakfast.jpg'),
    macros: { carbs: 8, protein: 42, fat: 50 },
    nutrients: [
      { label: 'Carbs', value: '6 g', bold: true },
      { label: 'Fiber', value: '1.2 g' },
      { label: 'Sugar', value: '2.1 g' },
      { label: 'Protein', value: '24 g', bold: true },
      { label: 'Fat', value: '28 g', bold: true },
    ],
  },
  {
    id: 'salmon-bowl',
    name: 'Salmon protein bowl',
    portionLabel: '1 portion (280 g)',
    portionDetail: '1 portion (280 g / 520 Kcal)',
    image: require('../../../../assets/images/chat/food-salmon.jpg'),
    macros: { carbs: 18, protein: 48, fat: 34 },
    nutrients: [
      { label: 'Carbs', value: '22 g', bold: true },
      { label: 'Fiber', value: '3 g' },
      { label: 'Sugar', value: '4 g' },
      { label: 'Protein', value: '32 g', bold: true },
      { label: 'Fat', value: '18 g', bold: true },
    ],
  },
  {
    id: 'chicken-plate',
    name: 'Grilled chicken plate',
    portionLabel: '1 portion (250 g)',
    portionDetail: '1 portion (250 g / 480 Kcal)',
    image: require('../../../../assets/images/chat/food-chicken.jpg'),
    macros: { carbs: 5, protein: 70, fat: 25 },
    nutrients: [
      { label: 'Carbs', value: '4 g', bold: true },
      { label: 'Fiber', value: '0.8 g' },
      { label: 'Sugar', value: '1 g' },
      { label: 'Protein', value: '38 g', bold: true },
      { label: 'Fat', value: '12 g', bold: true },
    ],
  },
  {
    id: 'yogurt-parfait',
    name: 'Greek yogurt parfait',
    portionLabel: '1 portion (180 g)',
    portionDetail: '1 portion (180 g / 260 Kcal)',
    image: require('../../../../assets/images/chat/food-yogurt.jpg'),
    macros: { carbs: 35, protein: 40, fat: 25 },
    nutrients: [
      { label: 'Carbs', value: '28 g', bold: true },
      { label: 'Fiber', value: '2 g' },
      { label: 'Sugar', value: '18 g' },
      { label: 'Protein', value: '16 g', bold: true },
      { label: 'Fat', value: '6 g', bold: true },
    ],
  },
];

export function mealTitleFromParam(value?: string | string[]) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return 'Dinner';
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}
