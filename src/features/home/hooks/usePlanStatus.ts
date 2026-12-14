import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlanStatusResponse } from '@fitzen/contracts';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { aiApi } from '@/src/lib/api/aiApi';
import { getAccessToken } from '@/src/lib/api/client';
import { ApiError, describeApiError } from '@/src/lib/api/errors';
import { shouldPollPlan } from '../utils/planViewModel';

const POLL_MS = 5_000;
/** How long after onboarding a missing plan is shown as "preparing" rather than "none". */
const FIRST_PLAN_WINDOW_MS = 3 * 60 * 1000;

type State = {
  userId: string;
  plan: PlanStatusResponse | null;
  /** Access token for loading meal photos; fetched only when the plan has photos. */
  imageToken: string | null;
  error: string | null;
  checkedAt: number;
};

/**
 * The signed-in user's plan status. State is keyed by user so another
 * account's plan is never shown, and polling runs only while a plan is pending.
 */
export function usePlanStatus(options: { enabled: boolean; onboardingCompletedAt: string | null }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [state, setState] = useState<State | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const activeUser = useRef<string | null>(null);
  const seq = useRef(0);

  const current = state && state.userId === userId ? state : null;
  const completedAt = options.onboardingCompletedAt ? Date.parse(options.onboardingCompletedAt) : NaN;
  const expectingFirstPlan = !!current && Number.isFinite(completedAt) && current.checkedAt - completedAt < FIRST_PLAN_WINDOW_MS;

  const load = useCallback((uid: string) => {
    const requestId = ++seq.current;
    const stale = () => seq.current !== requestId || activeUser.current !== uid;
    return aiApi.getPlan().then(
      (plan) => {
        const hasPhotos = (plan.plan?.mealImages.length ?? 0) > 0;
        return (hasPhotos ? getAccessToken().catch(() => null) : Promise.resolve(null)).then((imageToken) => {
          if (!stale()) setState({ userId: uid, plan, imageToken, error: null, checkedAt: Date.now() });
        });
      },
      (err: unknown) => {
        if (stale()) return;
        const message = describeApiError(err);
        setState((s) =>
          s && s.userId === uid
            ? { ...s, error: message, checkedAt: Date.now() }
            : { userId: uid, plan: null, imageToken: null, error: message, checkedAt: Date.now() },
        );
      },
    );
  }, []);

  useEffect(() => {
    activeUser.current = userId;
    if (!userId || !options.enabled) return;
    void load(userId);
  }, [userId, options.enabled, load]);

  const polling = options.enabled && shouldPollPlan(current?.plan ?? null, expectingFirstPlan);
  useEffect(() => {
    if (!userId || !polling) return;
    const timer = setInterval(() => void load(userId), POLL_MS);
    return () => clearInterval(timer);
  }, [userId, polling, load]);

  const refresh = useCallback(async () => {
    if (userId && options.enabled) await load(userId);
  }, [userId, options.enabled, load]);

  /** Server confirms first; the card shows "preparing" only after a 202. */
  const regenerate = useCallback(async (): Promise<string | null> => {
    const uid = userId;
    if (!uid) return null;
    setRegenerating(true);
    try {
      const plan = await aiApi.regeneratePlan();
      if (activeUser.current === uid) {
        seq.current += 1;
        setState({ userId: uid, plan, imageToken: null, error: null, checkedAt: Date.now() });
      }
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'conflict') {
        void load(uid);
        return 'Your plan is already being prepared.';
      }
      if (err instanceof ApiError && err.kind === 'rate_limited') return "You've reached today's plan limit. Try again tomorrow.";
      return describeApiError(err);
    } finally {
      setRegenerating(false);
    }
  }, [userId, load]);

  return {
    plan: current?.plan ?? null,
    imageToken: current?.imageToken ?? null,
    error: current?.error ?? null,
    loading: options.enabled && !current,
    expectingFirstPlan,
    regenerating,
    refresh,
    regenerate,
  };
}
