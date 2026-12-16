import { useCallback, useEffect, useRef, useState } from 'react';
import type { FoodItem, FoodKind, LogEntry, SavedFood } from '@fitzen/contracts';
import type { MealLogTab } from '@/src/features/meal-log/utils/mealLogViewModel';
import { describeApiError } from '@/src/lib/api/errors';
import { nutritionApi } from '@/src/lib/api/nutritionApi';

export type FoodRow = {
  id: string;
  food: FoodItem;
  liked: boolean;
  /** Saved-food key for unliking; null until the food has been saved. */
  likeKey: string | null;
  /** Extra context, e.g. the day a history entry was logged. */
  meta?: string;
};

type ListState = { rows: FoodRow[]; nextCursor: string | null; loading: boolean; error: string | null };
const EMPTY: ListState = { rows: [], nextCursor: null, loading: false, error: null };

const fromSaved = (s: SavedFood): FoodRow => ({ id: `saved:${s.key}`, food: s.food, liked: s.liked, likeKey: s.key });

const dayLabel = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const fromEntry = (e: LogEntry): FoodRow => ({
  id: `entry:${e.id}`,
  food: e.food,
  liked: e.liked,
  likeKey: e.foodKey,
  meta: `${dayLabel(e.date)} · ${e.slot}`,
});

/** Recently used, liked, or logged foods of one kind. Lists are cached per tab and kind for the visit. */
export function useFoodList(tab: MealLogTab, kind: FoodKind) {
  const [lists, setLists] = useState<Record<string, ListState>>({});
  const listsRef = useRef(lists);
  useEffect(() => {
    listsRef.current = lists;
  }, [lists]);
  const key = `${tab}:${kind}`;
  const seq = useRef(0);

  const load = useCallback(
    async (more = false) => {
      const id = ++seq.current;
      const previous = listsRef.current[key];
      setLists((all) => ({ ...all, [key]: { ...(all[key] ?? EMPTY), loading: true, error: null } }));
      try {
        let rows: FoodRow[];
        let nextCursor: string | null = null;
        if (tab === 'history') {
          const res = await nutritionApi.history(kind, more ? (previous?.nextCursor ?? null) : null);
          rows = res.entries.map(fromEntry);
          nextCursor = res.nextCursor;
          if (more) rows = [...(previous?.rows ?? []), ...rows];
        } else {
          const res = tab === 'liked' ? await nutritionApi.favorites(kind) : await nutritionApi.recent(kind);
          rows = res.foods.map(fromSaved);
        }
        if (id !== seq.current) return;
        setLists((all) => ({ ...all, [key]: { rows, nextCursor, loading: false, error: null } }));
      } catch (err) {
        if (id !== seq.current) return;
        setLists((all) => ({ ...all, [key]: { ...(all[key] ?? EMPTY), loading: false, error: describeApiError(err) } }));
      }
    },
    [tab, kind, key],
  );

  const loaded = key in lists;
  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);

  return { ...(lists[key] ?? { ...EMPTY, loading: true }), refresh: () => load(false), loadMore: () => load(true) };
}

/** Open Food Facts search with a short debounce; queries under 2 characters are ignored. */
export function useFoodSearch(query: string) {
  const [result, setResult] = useState<{ q: string; foods: FoodItem[]; error: string | null }>({ q: '', foods: [], error: null });
  const q = query.trim();
  const active = q.length >= 2;

  useEffect(() => {
    if (q.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      nutritionApi.searchFoods(q).then(
        (res) => {
          if (!cancelled) setResult({ q, foods: res.foods, error: null });
        },
        (err: unknown) => {
          if (!cancelled) setResult({ q, foods: [], error: describeApiError(err) });
        },
      );
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q]);

  const current = active && result.q === q;
  return {
    active,
    q: current ? q : '',
    foods: current ? result.foods : [],
    error: current ? result.error : null,
    loading: active && !current,
  };
}
