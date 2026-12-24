import type { ProfileResponse } from '@fitzen/contracts';
import { ApiError, describeApiError } from '@/src/lib/api/errors';

export type HomeBannerState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'stale'; message: string }
  | { kind: 'missing' }
  | { kind: 'none' };

type ProfileLoadState = {
  status: 'loading' | 'ready' | 'missing' | 'error' | 'signedOut';
  error: ApiError | null;
  fromCache: boolean;
  refreshing: boolean;
};

/** Picks the single status line Home shows for the current profile state. */
export function homeBannerState(s: ProfileLoadState): HomeBannerState {
  if (s.status === 'loading') return { kind: 'loading' };
  if (s.status === 'signedOut') return { kind: 'none' };
  if (s.status === 'missing') return { kind: 'missing' };
  if (s.status === 'error') return { kind: 'error', message: describeApiError(s.error) };
  if (s.error) {
    const offline = s.error.kind === 'network' || s.error.kind === 'timeout';
    return {
      kind: 'stale',
      message: offline ? "You're offline. Showing your last saved targets." : "Couldn't refresh. Showing your last saved targets.",
    };
  }
  if (s.fromCache && !s.refreshing) {
    return { kind: 'stale', message: 'Showing your last saved targets.' };
  }
  return { kind: 'none' };
}

export type HomeMacro = { id: 'carbs' | 'protein' | 'fat' | 'fiber'; label: string; goalG: number };

/** Matches profile-service targets v3 (14 g fibre per 1,000 kcal, clamped). */
export function dailyFiberGoalG(calories: number, fiberG?: number | null) {
  if (fiberG != null) return fiberG;
  return Math.min(45, Math.max(18, Math.round((calories * 14) / 1000)));
}

export type HomeView = {
  calorieTarget: number;
  bmrKcal: number;
  tdeeKcal: number;
  macros: HomeMacro[];
  /** Short, user-facing notes about safety limits applied to the targets. */
  notes: string[];
};

/**
 * Everything Home shows about the user, derived only from the server
 * response. No value here is invented: intake, steps and water are not
 * tracked yet and are therefore absent rather than zero-filled.
 */
export function buildHomeView(response: ProfileResponse): HomeView {
  const { targets } = response;
  const notes: string[] = [];
  if (targets.restrictions.includes('minor_deficit_limited')) {
    notes.push('Under 18: your calorie target keeps a gentle deficit.');
  }
  if (targets.floorApplied) notes.push('Your target is held at a safe minimum.');
  if (targets.restrictions.some((r) => r.endsWith('_maintenance_only'))) {
    notes.push('Targets are set to maintenance. Please check with a clinician.');
  }

  return {
    calorieTarget: targets.calories,
    bmrKcal: targets.bmrKcal,
    tdeeKcal: targets.tdeeKcal,
    macros: [
      { id: 'carbs', label: 'Carbs', goalG: targets.carbsG },
      { id: 'protein', label: 'Protein', goalG: targets.proteinG },
      { id: 'fat', label: 'Fat', goalG: targets.fatG },
      { id: 'fiber', label: 'Fibre', goalG: dailyFiberGoalG(targets.calories, targets.fiberG) },
    ],
    notes,
  };
}
