import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { CreateLogEntry, DayLogResponse, LogEntry } from '@fitzen/contracts';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { describeApiError } from '@/src/lib/api/errors';
import { nutritionApi } from '@/src/lib/api/nutritionApi';

type DayState = { data: DayLogResponse | null; error: string | null; loading: boolean };

const EMPTY: DayState = { data: null, error: null, loading: false };
const days = new Map<string, DayState>();
const listeners = new Set<() => void>();
const inflight = new Map<string, Promise<void>>();

const keyOf = (userId: string, date: string) => `${userId}:${date}`;
const emit = () => listeners.forEach((l) => l());
const set = (key: string, next: DayState) => {
  days.set(key, next);
  emit();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function load(userId: string, date: string): Promise<void> {
  const key = keyOf(userId, date);
  const running = inflight.get(key);
  if (running) return running;
  set(key, { ...(days.get(key) ?? EMPTY), loading: true });
  const promise = nutritionApi
    .day(date)
    .then(
      (data) => set(key, { data, error: null, loading: false }),
      (err: unknown) => set(key, { ...(days.get(key) ?? EMPTY), error: describeApiError(err), loading: false }),
    )
    .finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise;
}

const withTotals = (data: DayLogResponse, entries: LogEntry[]): DayLogResponse => {
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const sum = (pick: (e: LogEntry) => number) => entries.reduce((s, e) => s + pick(e), 0);
  return {
    ...data,
    entries,
    totals: {
      kcal: Math.round(sum((e) => e.totals.kcal)),
      carbsG: round1(sum((e) => e.totals.carbsG)),
      proteinG: round1(sum((e) => e.totals.proteinG)),
      fatG: round1(sum((e) => e.totals.fatG)),
      fiberG: round1(sum((e) => e.totals.fiberG)),
      sugarG: round1(sum((e) => e.totals.sugarG)),
    },
  };
};

/**
 * The signed-in user's food log for one local day, shared by Home and the
 * meal log screen. Entries appear only after the server confirms them.
 */
export function useDayLog(date: string) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const key = userId ? keyOf(userId, date) : null;
  const state = useSyncExternalStore(
    subscribe,
    () => (key ? (days.get(key) ?? EMPTY) : EMPTY),
    () => EMPTY,
  );

  useEffect(() => {
    if (userId) void load(userId, date);
  }, [userId, date]);

  const refresh = useCallback(async () => {
    if (userId) await load(userId, date);
  }, [userId, date]);

  /** Retry-safe: reuse the same idempotency key for the same tap. */
  const add = useCallback(
    async (entry: Omit<CreateLogEntry, 'date'>, idempotencyKey: string) => {
      if (!userId) throw new Error('Not signed in');
      const created = await nutritionApi.addEntry({ ...entry, date }, idempotencyKey);
      const k = keyOf(userId, date);
      const current = days.get(k)?.data;
      if (current && !current.entries.some((e) => e.id === created.id)) {
        set(k, { data: withTotals(current, [...current.entries, created]), error: null, loading: false });
      } else if (!current) {
        void load(userId, date);
      }
      return created;
    },
    [userId, date],
  );

  const remove = useCallback(
    async (entryId: string) => {
      if (!userId) return;
      await nutritionApi.deleteEntry(entryId);
      const k = keyOf(userId, date);
      const current = days.get(k)?.data;
      if (current) set(k, { data: withTotals(current, current.entries.filter((e) => e.id !== entryId)), error: null, loading: false });
    },
    [userId, date],
  );

  return { day: state.data, error: state.error, loading: state.loading, refresh, add, remove };
}
