import { mealBudgets, type MealSlot, type PlanStatusResponse } from '@fitzen/contracts';
import type { RoutineItem } from '@/src/features/home/components/HomeDailyRoutine';

export type MealSlotView = {
  subtitle: string;
  /** Gateway path of the AI photo for this meal, when one exists. */
  imagePath: string | null;
};

const FOCUS_LABEL: Record<string, string> = {
  strength: 'Strength',
  cardio: 'Cardio',
  mobility: 'Mobility',
  mixed: 'Full body',
  recovery: 'Recovery',
};
const MAX_ROUTINE_SESSIONS = 3;
const WEEKDAY: Record<number, string> = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun' };

const readyPlan = (plan: PlanStatusResponse | null) => (plan?.status === 'ready' ? plan.plan : null);

/**
 * What each existing meal card shows. With a ready plan: the planned meal and
 * its server-calculated budget (plus its photo once generated). Before that:
 * the recommended budget from the same deterministic split the server uses,
 * applied to the user's server-calculated calorie target.
 */
export function mealSlotView(slot: MealSlot, plan: PlanStatusResponse | null, dailyCalories: number | null): MealSlotView {
  const ready = readyPlan(plan);
  const meal = ready?.nutrition?.meals.find((m) => m.slot === slot);
  const planned = ready?.nutrition?.mealBudgets.find((b) => b.slot === slot)?.kcal;
  if (meal && planned != null) {
    return {
      subtitle: `${meal.title} · ${planned} kcal`,
      imagePath: ready?.mealImages.find((image) => image.slot === slot)?.url ?? null,
    };
  }
  const budget = dailyCalories ? mealBudgets(dailyCalories).find((b) => b.slot === slot)?.kcal : null;
  return { subtitle: `Recommended: ${budget ?? '—'} kcal`, imagePath: null };
}

/** Workout sessions from a ready plan as Daily Routine rows, followed by the water habit. */
export function routineItems(plan: PlanStatusResponse | null): RoutineItem[] | null {
  const workout = readyPlan(plan)?.workout;
  if (!workout || workout.sessions.length === 0) return null;
  const sessions: RoutineItem[] = workout.sessions.slice(0, MAX_ROUTINE_SESSIONS).map((session) => ({
    id: `session-${session.day}`,
    title: session.title,
    streak: `${WEEKDAY[session.day] ?? `Day ${session.day}`} · ${FOCUS_LABEL[session.focus] ?? 'Workout'} · ${session.exercises.length} exercises`,
    duration: `${workout.sessionDurationMin} Min`,
    kind: 'workout',
  }));
  const waterMl = readyPlan(plan)?.nutrition?.waterMl;
  const water: RoutineItem = waterMl
    ? {
        id: 'water',
        title: `Drink ${(waterMl / 1000).toFixed(1)} L of water`,
        streak: `Daily habit · ${Math.ceil(waterMl / 250)} glasses`,
        duration: 'All day',
        kind: 'habit',
      }
    : { id: 'water', title: 'Drink a glass of water.', streak: 'Daily habit', duration: '5 Min', kind: 'habit' };
  return [...sessions, water];
}

/** Poll while a plan, or its meal photos, are on the way; stop once they settle. */
export function shouldPollPlan(plan: PlanStatusResponse | null, expectingFirstPlan: boolean) {
  if (!plan) return false;
  if (plan.status === 'queued' || plan.status === 'generating') return true;
  if (plan.status === 'ready') return plan.plan?.imageStatus === 'pending';
  return plan.status === 'none' && expectingFirstPlan;
}
