import type { ImageSource } from 'expo-image';
import type { LucideIcon } from 'lucide-react-native';
import { Activity, Apple, Dumbbell, Leaf } from 'lucide-react-native';

export type ChatRole = 'assistant' | 'user';

export type FoodSuggestion = {
  id: string;
  name: string;
  portion: string;
  image: ImageSource;
};

export type PlanAdjustment = {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  icon: LucideIcon;
  iconBg: string;
  badgeBg: string;
  badgeText: string;
};

export type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
  time?: string;
  foods?: FoodSuggestion[];
  planAdjustments?: PlanAdjustment[];
  showPlanActions?: boolean;
  showActions?: boolean;
};

export const BOTTOM_SUGGESTIONS = [
  { id: 'protein', label: 'High Protein Foods', emoji: '🍗' },
  { id: 'lowcal', label: 'Low-Calorie Meal', emoji: '🥗' },
  { id: 'macros', label: 'Macro Balanced', emoji: '⚖️' },
  { id: 'snack', label: 'Healthy Snacks', emoji: '🍎' },
] as const;

export const PROTEIN_FOODS: FoodSuggestion[] = [
  {
    id: 'chicken',
    name: 'Grilled Chicken Breast',
    portion: '200g',
    image: require('../../../../assets/images/chat/food-chicken.jpg'),
  },
  {
    id: 'yogurt',
    name: 'Greek Yogurt',
    portion: '200g',
    image: require('../../../../assets/images/chat/food-yogurt.jpg'),
  },
  {
    id: 'salmon',
    name: 'Salmon Fillet',
    portion: '150g',
    image: require('../../../../assets/images/chat/food-salmon.jpg'),
  },
];

export const PLAN_ADJUSTMENTS: PlanAdjustment[] = [
  {
    id: 'workout',
    title: 'Workout Plan',
    subtitle: 'Switched to recovery mode',
    badge: 'Adjusted',
    icon: Dumbbell,
    iconBg: 'rgba(226, 241, 99, 0.22)',
    badgeBg: 'rgba(226, 241, 99, 0.18)',
    badgeText: '#C9D84A',
  },
  {
    id: 'calories',
    title: 'Calories Target',
    subtitle: 'Reduced by 180 kcal',
    badge: 'Updated',
    icon: Apple,
    iconBg: 'rgba(32, 169, 139, 0.22)',
    badgeBg: 'rgba(32, 169, 139, 0.18)',
    badgeText: '#20A98B',
  },
  {
    id: 'cardio',
    title: 'Cardio',
    subtitle: 'Rescheduled to 6:30 PM',
    badge: 'Rescheduled',
    icon: Activity,
    iconBg: 'rgba(240, 138, 58, 0.22)',
    badgeBg: 'rgba(240, 138, 58, 0.18)',
    badgeText: '#F08A3A',
  },
  {
    id: 'nutrition',
    title: 'Nutrition',
    subtitle: 'Added High-protein snack',
    badge: 'Added',
    icon: Leaf,
    iconBg: 'rgba(78, 160, 224, 0.22)',
    badgeBg: 'rgba(78, 160, 224, 0.18)',
    badgeText: '#4EA0E0',
  },
];

/** Home FAB Food Assistant — previous chat seed. */
export const FOOD_ASSISTANT_CHAT: ChatMessage[] = [
  {
    id: 'm1',
    role: 'assistant',
    text: "Hi! I'm your Food Assistant. Beyond generic AI we match your macros, cravings, and patterns to craft the right meal plan, every day.",
    showActions: true,
  },
  {
    id: 'm2',
    role: 'user',
    text: 'Give me high-protein food recommendations.',
  },
  {
    id: 'm3',
    role: 'assistant',
    text: 'High-protein foods matched to your macros, with portions optimized for muscle gain.',
    foods: PROTEIN_FOODS,
    showActions: true,
  },
];

/** AI Coach tab — plan-adjustment conversation seed. */
export const INITIAL_CHAT: ChatMessage[] = [
  {
    id: 'm1',
    role: 'user',
    text: 'I skipped workout Today, feeling a bit tired 😋',
    time: '11:25',
  },
  {
    id: 'm2',
    role: 'assistant',
    text: "No worries, Alex! I've adjusted your plan to keep you on track without overloading your body. Here's what I've changed:",
    time: '11:25',
    planAdjustments: PLAN_ADJUSTMENTS,
    showPlanActions: true,
  },
];
