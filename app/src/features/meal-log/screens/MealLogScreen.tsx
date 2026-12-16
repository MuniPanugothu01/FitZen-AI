import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  Heart,
  MoreHorizontal,
  Plus,
  Scale,
  Search,
  Sparkles,
  X,
} from 'lucide-react-native';
import type { FoodItem } from '@fitzen/contracts';
import { HOME_MEAL_SLOTS } from '@/src/features/home/data/homeFeed';
import { usePlanStatus } from '@/src/features/home/hooks/usePlanStatus';
import { AiMealComposer } from '@/src/features/meal-log/components/AiMealComposer';
import { FoodThumb } from '@/src/features/meal-log/components/FoodThumb';
import { useAccessToken } from '@/src/features/meal-log/hooks/useAccessToken';
import { MealDetailSheet, type MealSheetItem } from '@/src/features/meal-log/components/MealDetailSheet';
import { useDayLog } from '@/src/features/meal-log/data/dayLogStore';
import { useFoodList, useFoodSearch, type FoodRow } from '@/src/features/meal-log/hooks/useMealLogData';
import {
  CATEGORY_KIND,
  dateFromParam,
  foodIdentity,
  mealTitle,
  planMealFood,
  portionLabel,
  remainingForSlot,
  slotEntries,
  slotFromParams,
  slotTargets,
  type MealLogCategory,
  type MealLogTab,
} from '@/src/features/meal-log/utils/mealLogViewModel';
import { useProfile } from '@/src/features/profile/context/ProfileContext';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { aiApi } from '@/src/lib/api/aiApi';
import { ApiError, describeApiError } from '@/src/lib/api/errors';
import { nutritionApi } from '@/src/lib/api/nutritionApi';
import { useTheme } from '@/src/theme/ThemeContext';
import { safePush, withNavLock } from '@/src/utils/safeNavigation';

const GREEN = '#8FD14F';
const GREEN_SOFT = '#E7F3D8';
const HERO_TEXT = '#3A3A3A';

function newKey() {
  const uuid = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID?.();
  if (uuid) return uuid;
  const part = () => Math.random().toString(36).slice(2, 12);
  return `${Date.now().toString(36)}-${part()}-${part()}`;
}

type Suggestions = { foods: FoodItem[]; loading: boolean; error: string | null };
type IdeaKind = 'meal' | 'recipe';

/**
 * Meal log screen — search (Open Food Facts + AI estimate), daily intake from
 * the food log, Recently / Liked / History lists, today's AI plan meal and AI
 * recipe suggestions. Entries are shown only after the server saves them.
 */
export function MealLogScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ meal?: string; slot?: string; date?: string }>();
  const slot = useMemo(() => slotFromParams(params.slot, params.meal), [params.slot, params.meal]);
  const title = useMemo(() => mealTitle(slot, params.meal), [slot, params.meal]);
  const date = useMemo(() => dateFromParam(params.date), [params.date]);
  const fallbackImage = useMemo<ImageSource>(
    () => HOME_MEAL_SLOTS.find((m) => m.id === slot)?.image ?? HOME_MEAL_SLOTS[0]!.image,
    [slot],
  );

  const profileState = useProfile();
  const { targets } = profileState;
  const dayLog = useDayLog(date);
  const planStatus = usePlanStatus({
    enabled: profileState.status === 'ready' && !profileState.fromCache,
    onboardingCompletedAt: profileState.profile?.onboardingCompletedAt ?? null,
  });

  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<MealLogTab>('recently');
  const [category, setCategory] = useState<MealLogCategory>('meals');
  const kind = CATEGORY_KIND[category];
  const list = useFoodList(tab, kind);
  const search = useFoodSearch(query);

  const [selected, setSelected] = useState<MealSheetItem | null>(null);
  const [composer, setComposer] = useState<{ visible: boolean; text?: string }>({ visible: false });
  const [likes, setLikes] = useState<Record<string, { liked: boolean; key: string | null }>>({});
  const [quick, setQuick] = useState<Record<string, 'saving' | 'done'>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [ideas, setIdeas] = useState<Partial<Record<IdeaKind, Suggestions>>>({});
  const pendingKeys = useRef(new Map<string, string>());

  const { refreshControl } = usePullToRefresh(async () => {
    await Promise.all([dayLog.refresh(), list.refresh(), planStatus.refresh()]);
  });

  const accessToken = useAccessToken();
  const imageFor = useCallback(
    (food: FoodItem): ImageSource | null => {
      if (food.imageUrl) return { uri: food.imageUrl };
      if (food.source === 'plan') {
        const path = planStatus.plan?.plan?.mealImages.find((img) => img.slot === slot)?.url;
        if (path && planStatus.imageToken) return aiApi.planImageSource(path, planStatus.imageToken);
      }
      return accessToken ? nutritionApi.foodPhotoSource(food.name, accessToken) : null;
    },
    [planStatus.plan, planStatus.imageToken, slot, accessToken],
  );

  const likeState = (food: FoodItem, liked: boolean, key: string | null) =>
    likes[foodIdentity(food)] ?? { liked, key };

  const openFood = (food: FoodItem, liked = false, key: string | null = null) => {
    const state = likeState(food, liked, key);
    withNavLock(() => setSelected({ food, image: imageFor(food), fallback: fallbackImage, liked: state.liked }));
  };

  /** Same food and servings reuse their request key until the server confirms, so retries never duplicate. */
  const track = useCallback(
    async (food: FoodItem, servings: number) => {
      const id = `${foodIdentity(food)}|${servings}`;
      const key = pendingKeys.current.get(id) ?? newKey();
      pendingKeys.current.set(id, key);
      try {
        await dayLog.add({ slot, servings, food }, key);
        pendingKeys.current.delete(id);
      } catch (err) {
        throw new Error(describeApiError(err));
      }
      if (tab === 'recently') void list.refresh();
    },
    [dayLog, slot, tab, list],
  );

  const quickAdd = async (rowId: string, food: FoodItem) => {
    if (quick[rowId]) return;
    setQuick((q) => ({ ...q, [rowId]: 'saving' }));
    setNotice(null);
    try {
      await track(food, 1);
      setQuick((q) => ({ ...q, [rowId]: 'done' }));
    } catch (err) {
      setQuick((q) => {
        const next = { ...q };
        delete next[rowId];
        return next;
      });
      setNotice(err instanceof Error ? err.message : 'Could not save. Please try again.');
    }
  };

  const toggleLike = async (item: MealSheetItem) => {
    const id = foodIdentity(item.food);
    const current = likes[id] ?? { liked: item.liked, key: null };
    try {
      if (current.liked) {
        const key = current.key ?? (await nutritionApi.like(item.food)).key;
        await nutritionApi.unlike(key);
        setLikes((l) => ({ ...l, [id]: { liked: false, key } }));
        setSelected((s) => (s && foodIdentity(s.food) === id ? { ...s, liked: false } : s));
      } else {
        const saved = await nutritionApi.like(item.food);
        setLikes((l) => ({ ...l, [id]: { liked: true, key: saved.key } }));
        setSelected((s) => (s && foodIdentity(s.food) === id ? { ...s, liked: true } : s));
      }
      if (tab === 'liked') void list.refresh();
    } catch (err) {
      Alert.alert('Could not update', describeApiError(err));
    }
  };

  const removeEntry = (entryId: string, name: string) => {
    Alert.alert(`Remove ${name}?`, `It will be removed from ${title}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          dayLog.remove(entryId).catch((err: unknown) => setNotice(describeApiError(err)));
        },
      },
    ]);
  };

  const remainingKcal = remainingForSlot(dayLog.day, slot, targets?.calories ?? null);
  const planFood = useMemo(
    () => planMealFood(planStatus.plan, slot, targets ?? null),
    [planStatus.plan, slot, targets],
  );
  const planFoodName = planFood?.name ?? null;
  /** AI ideas for this meal; "more" keeps what is shown and asks for different dishes. */
  const loadIdeas = useCallback(
    async (ideaKind: IdeaKind, more = false) => {
      const shown = more ? (ideas[ideaKind]?.foods ?? []) : [];
      if (ideas[ideaKind]?.loading) return;
      setIdeas((all) => ({ ...all, [ideaKind]: { foods: shown, loading: true, error: null } }));
      try {
        const exclude = [...shown.map((f) => f.name), ...(planFoodName ? [planFoodName] : [])];
        const budget = remainingKcal && remainingKcal >= 50 ? remainingKcal : undefined;
        const res = await nutritionApi.suggest(slot, ideaKind, budget, exclude).catch(async (err: unknown) => {
          // The AI provider has a per-minute token cap; wait it out once instead of failing.
          if (!(err instanceof ApiError) || err.code !== 'RATE_LIMITED') throw err;
          await new Promise((resolve) => setTimeout(resolve, Math.min(err.retryAfterSec ?? 20, 30) * 1000));
          return nutritionApi.suggest(slot, ideaKind, budget, exclude);
        });
        const known = new Set(shown.map((f) => f.name.toLowerCase()));
        const fresh = res.recipes.filter((f) => !known.has(f.name.toLowerCase()));
        setIdeas((all) => ({ ...all, [ideaKind]: { foods: [...shown, ...fresh], loading: false, error: null } }));
      } catch (err) {
        setIdeas((all) => ({ ...all, [ideaKind]: { foods: shown, loading: false, error: describeApiError(err) } }));
      }
    },
    [slot, remainingKcal, ideas, planFoodName],
  );

  const openMenu = () => {
    Alert.alert(title, undefined, [
      {
        text: 'New AI meal plan',
        onPress: () => {
          void planStatus.regenerate().then((message) =>
            Alert.alert(
              message ? 'Meal plan' : 'New plan on the way',
              message ?? 'Your AI meal plan and its photos are being prepared. Home updates when it is ready.',
            ),
          );
        },
      },
      { text: `More ${title.toLowerCase()} ideas`, onPress: () => { setCategory('meals'); void loadIdeas('meal', true); } },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const logged = slotEntries(dayLog.day, slot);
  // The intake card covers this meal only: what is logged here vs. this meal's share of the daily targets.
  const slotGoal = useMemo(() => slotTargets(targets ?? null, slot), [targets, slot]);
  const eaten = logged.totals;
  const calorieGoal = slotGoal?.kcal ?? null;
  const calorieProgress = calorieGoal ? Math.min(1, eaten.kcal / calorieGoal) : 0;
  const ratio = (current: number, goal: number | undefined) => (goal ? Math.min(1, current / goal) : 0);

  const ideaKind: IdeaKind | null =
    tab !== 'recently' ? null : category === 'meals' ? 'meal' : category === 'recipe' ? 'recipe' : null;
  const currentIdeas = ideaKind ? ideas[ideaKind] : undefined;
  const ideaRows: FoodRow[] = (currentIdeas?.foods ?? []).map((food, i) => ({
    id: `ai:${ideaKind}:${i}:${food.name}`,
    food,
    liked: false,
    likeKey: null,
    meta: ideaKind === 'meal' ? 'AI idea' : 'AI recipe',
  }));
  const extraRows: FoodRow[] = [
    ...(category === 'meals' && planFood ? [{ id: 'plan', food: planFood, liked: false, likeKey: null, meta: 'Your AI plan' }] : []),
    ...ideaRows,
  ];

  useEffect(() => {
    if (ideaKind && !ideas[ideaKind] && !search.active) void loadIdeas(ideaKind);
  }, [ideaKind, ideas, search.active, loadIdeas]);
  const rows: FoodRow[] = search.active
    ? search.foods.map((food) => ({ id: `off:${foodIdentity(food)}`, food, liked: false, likeKey: null }))
    : [...extraRows, ...list.rows];

  const renderCard = (row: FoodRow) => {
    const state = likeState(row.food, row.liked, row.likeKey);
    const status = quick[row.id];
    return (
      <Pressable
        key={row.id}
        accessibilityRole="button"
        accessibilityLabel={`Open ${row.food.name}`}
        onPress={() => openFood(row.food, row.liked, row.likeKey)}
        style={[styles.foodCard, { backgroundColor: colors.card }]}
      >
        <View style={[styles.foodImageWrap, { backgroundColor: colors.chip }]}>
          <FoodThumb source={imageFor(row.food)} fallback={fallbackImage} style={styles.foodImage} />
        </View>
        <View style={styles.foodBody}>
          <View style={styles.foodCopy}>
            <Text style={[styles.foodName, { color: colors.text }]} numberOfLines={1}>
              {row.food.name}
            </Text>
            <View style={styles.portionRow}>
              {row.meta === 'Your AI plan' || row.meta === 'AI recipe' ? (
                <Sparkles size={13} color={colors.textMuted} strokeWidth={2} />
              ) : (
                <Scale size={13} color={colors.textMuted} strokeWidth={2} />
              )}
              <Text style={[styles.portionText, { color: colors.textMuted }]} numberOfLines={1}>
                {row.meta ? `${row.meta} · ` : ''}
                {portionLabel(row.food)}
              </Text>
              {state.liked ? <Heart size={12} color={GREEN} fill={GREEN} strokeWidth={2} /> : null}
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={status === 'done' ? `${row.food.name} tracked` : `Track ${row.food.name}`}
            accessibilityState={{ busy: status === 'saving' }}
            disabled={status != null}
            onPress={() => void quickAdd(row.id, row.food)}
            style={styles.addBtn}
          >
            {status === 'saving' ? (
              <ActivityIndicator size="small" color="#5F8F3A" />
            ) : status === 'done' ? (
              <Check size={18} color="#5F8F3A" strokeWidth={2.8} />
            ) : (
              <Plus size={18} color="#5F8F3A" strokeWidth={2.6} />
            )}
          </Pressable>
        </View>
      </Pressable>
    );
  };

  const emptyText = (() => {
    if (tab === 'liked') return 'Tap the heart on any food to keep it here.';
    if (tab === 'history') return 'Foods you log will appear here.';
    return 'Search a food above, or tap EDD MEAL to describe it to the AI.';
  })();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={colors.statusBar} />

      <LinearGradient
        colors={['#F7E7B8', '#D8F07A', '#B8E85C']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: Math.max(insets.top, 10) }]}
      >
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={10}
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.navigate('/home');
            }}
            style={styles.topIconBtn}
          >
            <X size={22} color={HERO_TEXT} strokeWidth={2.4} />
          </Pressable>

          <Text style={styles.topTitle}>{title}</Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More options"
            hitSlop={10}
            onPress={openMenu}
            style={styles.topIconBtn}
          >
            {planStatus.regenerating ? (
              <ActivityIndicator color={HERO_TEXT} />
            ) : (
              <MoreHorizontal size={24} color={HERO_TEXT} strokeWidth={2.2} />
            )}
          </Pressable>
        </View>

        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchShell,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Search size={18} color={colors.textMuted} strokeWidth={2.2} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Food, meal or brand"
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
              returnKeyType="search"
              maxLength={80}
            />
            {query ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} onPress={() => setQuery('')}>
                <X size={16} color={colors.textMuted} strokeWidth={2.4} />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Scan barcode"
            onPress={() => safePush('/scanner')}
            style={[styles.scannerBtn, { backgroundColor: colors.surface }]}
          >
            <Image
              source={require('../../../../assets/images/meal-log/barcode-scanner.jpg')}
              style={styles.scannerIcon}
              contentFit="cover"
            />
          </Pressable>
        </View>
      </LinearGradient>

      <View style={[styles.body, { backgroundColor: colors.background }]}>
        <View style={[styles.intakeCard, { backgroundColor: colors.card }]}>
          <View style={styles.intakeHeader}>
            <Text style={[styles.intakeLabel, { color: colors.text }]}>
              {title} intake
            </Text>
            <Text style={[styles.intakeValue, { color: colors.text }]}>
              {eaten.kcal}/{calorieGoal ?? '—'} kcal
            </Text>
          </View>

          <View style={[styles.mainTrack, { backgroundColor: colors.track }]}>
            <View
              style={[
                styles.mainFill,
                { width: `${Math.max(calorieProgress * 100, 4)}%` },
              ]}
            />
          </View>

          <View style={styles.macroRow}>
            <MacroStat
              label="Carbs"
              current={eaten.carbsG}
              goal={slotGoal?.carbsG ?? null}
              progress={ratio(eaten.carbsG, slotGoal?.carbsG)}
              textColor={colors.text}
              mutedColor={colors.textMuted}
              trackColor={colors.track}
            />
            <MacroStat
              label="Protein"
              current={eaten.proteinG}
              goal={slotGoal?.proteinG ?? null}
              progress={ratio(eaten.proteinG, slotGoal?.proteinG)}
              textColor={colors.text}
              mutedColor={colors.textMuted}
              trackColor={colors.track}
            />
            <MacroStat
              label="Fat"
              current={eaten.fatG}
              goal={slotGoal?.fatG ?? null}
              progress={ratio(eaten.fatG, slotGoal?.fatG)}
              textColor={colors.text}
              mutedColor={colors.textMuted}
              trackColor={colors.track}
            />
          </View>
        </View>

        <View style={[styles.tabsShell, { backgroundColor: colors.chip }]}>
          {(
            [
              { id: 'recently', label: 'Recently' },
              { id: 'liked', label: 'Liked' },
              { id: 'history', label: 'History' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(item.id)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text
                  style={[
                    styles.tabText,
                    { color: colors.text },
                    active && styles.tabTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.categoryRow}>
          {(
            [
              { id: 'food', label: 'FOOD' },
              { id: 'meals', label: 'MEALS' },
              { id: 'recipe', label: 'RECIPE' },
            ] as const
          ).map((item) => {
            const active = category === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setCategory(item.id)}
                style={[
                  styles.categoryItem,
                  active && [
                    styles.categoryItemActive,
                    { backgroundColor: colors.surface },
                  ],
                ]}
              >
                <Heart
                  size={18}
                  color={active ? GREEN : colors.iconMuted}
                  fill={active ? GREEN : 'transparent'}
                  strokeWidth={2.2}
                />
                <Text
                  style={[
                    styles.categoryLabel,
                    { color: colors.iconMuted },
                    active && styles.categoryLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          style={styles.list}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 12) + 56 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={refreshControl}
        >
          {notice ? (
            <Text accessibilityRole="alert" style={styles.noticeText}>
              {notice}
            </Text>
          ) : null}

          {search.active ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Estimate ${query.trim()} with AI`}
              onPress={() => setComposer({ visible: true, text: query.trim() })}
              style={[styles.foodCard, { backgroundColor: colors.card }]}
            >
              <View style={[styles.foodImageWrap, styles.aiIconWrap]}>
                <Sparkles size={26} color="#5F8F3A" strokeWidth={2.2} />
              </View>
              <View style={styles.foodBody}>
                <View style={styles.foodCopy}>
                  <Text style={[styles.foodName, { color: colors.text }]} numberOfLines={1}>
                    “{query.trim()}”
                  </Text>
                  <Text style={[styles.portionText, styles.aiHint, { color: colors.textMuted }]} numberOfLines={1}>
                    Ask AI to estimate this meal
                  </Text>
                </View>
                <View style={styles.addBtn}>
                  <Plus size={18} color="#5F8F3A" strokeWidth={2.6} />
                </View>
              </View>
            </Pressable>
          ) : (
            logged.entries.length > 0 && (
              <>
                <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
                  In your {title.toLowerCase()} · {logged.kcal} kcal
                </Text>
                {logged.entries.map((entry) => (
                  <Pressable
                    key={entry.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${entry.food.name}`}
                    onPress={() => openFood(entry.food, entry.liked, entry.foodKey)}
                    style={[styles.foodCard, { backgroundColor: colors.card }]}
                  >
                    <View style={[styles.foodImageWrap, { backgroundColor: colors.chip }]}>
                      <FoodThumb source={imageFor(entry.food)} fallback={fallbackImage} style={styles.foodImage} />
                    </View>
                    <View style={styles.foodBody}>
                      <View style={styles.foodCopy}>
                        <Text style={[styles.foodName, { color: colors.text }]} numberOfLines={1}>
                          {entry.food.name}
                        </Text>
                        <View style={styles.portionRow}>
                          <Check size={13} color="#5F8F3A" strokeWidth={2.4} />
                          <Text style={[styles.portionText, { color: colors.textMuted }]} numberOfLines={1}>
                            {portionLabel(entry.food, entry.servings)}
                          </Text>
                        </View>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${entry.food.name}`}
                        onPress={() => removeEntry(entry.id, entry.food.name)}
                        style={[styles.addBtn, { backgroundColor: colors.chip }]}
                      >
                        <X size={16} color={colors.textMuted} strokeWidth={2.6} />
                      </Pressable>
                    </View>
                  </Pressable>
                ))}
                <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>Add more</Text>
              </>
            )
          )}

          {rows.map(renderCard)}

          {ideaKind && !search.active ? (
            currentIdeas?.loading ? (
              <View style={styles.stateRow}>
                <ActivityIndicator color={GREEN} />
                <Text style={[styles.stateText, { color: colors.textMuted }]}>
                  AI is picking {ideaKind === 'meal' ? 'meals' : 'recipes'} for your {title.toLowerCase()}…
                </Text>
              </View>
            ) : currentIdeas?.error ? (
              <Pressable accessibilityRole="button" onPress={() => void loadIdeas(ideaKind, true)} style={styles.stateRow}>
                <Text style={[styles.stateText, { color: colors.textMuted }]}>{currentIdeas.error} Tap to retry.</Text>
              </Pressable>
            ) : currentIdeas ? (
              <Pressable accessibilityRole="button" onPress={() => void loadIdeas(ideaKind, true)} style={styles.stateRow}>
                <Sparkles size={14} color="#5F8F3A" strokeWidth={2.2} />
                <Text style={[styles.stateText, styles.linkText]}>
                  More {title.toLowerCase()} {ideaKind === 'meal' ? 'ideas' : 'recipes'}
                </Text>
              </Pressable>
            ) : null
          ) : null}

          {search.active && search.loading ? (
            <View style={styles.stateRow}>
              <ActivityIndicator color={GREEN} />
            </View>
          ) : null}
          {search.active && !search.loading && search.error ? (
            <Text style={[styles.stateText, { color: colors.textMuted }]}>{search.error}</Text>
          ) : null}
          {search.active && !search.loading && !search.error && search.q && search.foods.length === 0 ? (
            <Text style={[styles.stateText, { color: colors.textMuted }]}>
              No packaged foods found. Ask the AI above instead.
            </Text>
          ) : null}

          {!search.active && list.loading && list.rows.length === 0 ? (
            <View style={styles.stateRow}>
              <ActivityIndicator color={GREEN} />
            </View>
          ) : null}
          {!search.active && list.error ? (
            <Pressable accessibilityRole="button" onPress={() => void list.refresh()} style={styles.stateRow}>
              <Text style={[styles.stateText, { color: colors.textMuted }]}>{list.error} Tap to retry.</Text>
            </Pressable>
          ) : null}
          {!search.active && !list.loading && !list.error && rows.length === 0 && !ideaKind ? (
            <Text style={[styles.stateText, { color: colors.textMuted }]}>{emptyText}</Text>
          ) : null}
          {!search.active && tab === 'history' && list.nextCursor ? (
            <Pressable accessibilityRole="button" onPress={() => void list.loadMore()} style={styles.stateRow}>
              {list.loading ? <ActivityIndicator color={GREEN} /> : <Text style={[styles.stateText, styles.linkText]}>Load more</Text>}
            </Pressable>
          ) : null}
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add meal with AI"
          onPress={() => setComposer({ visible: true })}
          style={[
            styles.eddMealBtn,
            { bottom: Math.max(insets.bottom, 10) + 8 },
          ]}
        >
          <Text style={styles.eddMealText}>EDD MEAL</Text>
          <Plus size={16} color={GREEN} strokeWidth={2.8} />
        </Pressable>
      </View>

      <MealDetailSheet
        item={selected}
        visible={selected != null}
        onClose={() => setSelected(null)}
        onTrack={async (food, servings) => {
          await track(food, servings);
          setSelected(null);
        }}
        onToggleLike={(item) => void toggleLike(item)}
      />

      <AiMealComposer
        visible={composer.visible}
        slot={slot}
        mealTitle={title}
        initialText={composer.text}
        onClose={() => setComposer({ visible: false })}
        onOpen={(food) => {
          setComposer({ visible: false });
          openFood(food);
        }}
        onTrack={(food) => track(food, 1)}
      />
    </View>
  );
}

function MacroStat({
  label,
  current,
  goal,
  progress,
  textColor,
  mutedColor,
  trackColor,
}: {
  label: string;
  current: number;
  goal: number | null;
  progress: number;
  textColor: string;
  mutedColor: string;
  trackColor: string;
}) {
  return (
    <View style={styles.macroCol}>
      <Text style={[styles.macroLabel, { color: textColor }]}>{label}</Text>
      <Text style={[styles.macroValue, { color: mutedColor }]}>
        {Math.round(current)}/{goal ?? '—'} g
      </Text>
      <View style={[styles.macroTrack, { backgroundColor: trackColor }]}>
        <View
          style={[
            styles.macroFill,
            { width: `${Math.max(progress * 100, 6)}%` },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  hero: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  topIconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontFamily: 'Inter_700Bold',
    color: HERO_TEXT,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchShell: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_400Regular',
  },
  scannerBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: GREEN,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  scannerIcon: {
    width: '100%',
    height: '100%',
  },
  intakeCard: {
    marginTop: 12,
    marginHorizontal: 16,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  intakeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  intakeLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
  },
  intakeValue: {
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
  },
  mainTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 14,
  },
  mainFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: GREEN,
  },
  macroRow: {
    flexDirection: 'row',
    gap: 12,
  },
  macroCol: {
    flex: 1,
  },
  macroLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_500Medium',
  },
  macroValue: {
    marginTop: 2,
    marginBottom: 6,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_400Regular',
  },
  macroTrack: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  macroFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: GREEN,
  },
  body: {
    flex: 1,
  },
  tabsShell: {
    marginTop: 12,
    marginHorizontal: 16,
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
  },
  tabPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: {
    backgroundColor: GREEN,
  },
  tabText: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  categoryRow: {
    marginTop: 10,
    marginHorizontal: 16,
    flexDirection: 'row',
    gap: 4,
    backgroundColor: 'transparent',
  },
  categoryItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 12,
    backgroundColor: 'transparent',
  },
  categoryItemActive: {},
  categoryLabel: {
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.3,
    fontFamily: 'Inter_700Bold',
  },
  categoryLabelActive: {
    color: GREEN,
  },
  list: {
    flex: 1,
    marginTop: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  foodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 14,
    gap: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  foodImageWrap: {
    width: 58,
    height: 58,
    borderRadius: 999,
    overflow: 'hidden',
  },
  foodImage: {
    width: 58,
    height: 58,
    borderRadius: 999,
  },
  aiIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GREEN_SOFT,
  },
  aiHint: {
    marginTop: 5,
  },
  foodBody: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  foodCopy: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  foodName: {
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'Inter_700Bold',
  },
  portionRow: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  portionText: {
    flexShrink: 1,
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_400Regular',
  },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GREEN_SOFT,
  },
  sectionLabel: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    fontFamily: 'Inter_700Bold',
    textTransform: 'uppercase',
  },
  stateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  stateText: {
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
  },
  linkText: {
    color: '#5F8F3A',
    fontFamily: 'Inter_700Bold',
  },
  noticeText: {
    color: '#D64545',
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
  },
  eddMealBtn: {
    position: 'absolute',
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eddMealText: {
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 0.6,
    fontFamily: 'Inter_700Bold',
    color: GREEN,
  },
});
