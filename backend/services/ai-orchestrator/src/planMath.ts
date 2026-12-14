import type { AiUserContext } from '@fitzen/contracts';

export { MEAL_SPLIT_VERSION, mealBudgets } from '@fitzen/contracts';

const SESSIONS_BY_FREQUENCY: Record<string, number> = { '1_2_days': 2, '3_4_days': 3, '5_6_days': 5, every_day: 6 };

/**
 * Sessions per week from the user's chosen frequency. Beginners and users with
 * cardiometabolic flags are capped at 4; everyone keeps at least one rest day.
 */
export function sessionsPerWeek(ctx: Pick<AiUserContext, 'workoutFrequency' | 'experienceLevel' | 'healthFlags'>) {
  const base = SESSIONS_BY_FREQUENCY[ctx.workoutFrequency] ?? 3;
  const cautious = ctx.experienceLevel === 'beginner' || ctx.healthFlags.includes('cardiometabolic');
  return Math.min(base, cautious ? 4 : 6);
}
