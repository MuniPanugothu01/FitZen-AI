import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AiChatFab } from '@/src/features/home/components/AiChatFab';
import { HomeActivityCards } from '@/src/features/home/components/HomeActivityCards';
import { HomeDailyRoutine } from '@/src/features/home/components/HomeDailyRoutine';
import { HomeDateNav } from '@/src/features/home/components/HomeDateNav';
import { HomeMealPlanCard } from '@/src/features/home/components/HomeMealPlanCard';
import { usePlanStatus } from '@/src/features/home/hooks/usePlanStatus';
import { mealSlotView, routineItems } from '@/src/features/home/utils/planViewModel';
import { aiApi } from '@/src/lib/api/aiApi';
import { HomeStatsHero } from '@/src/features/home/components/HomeStatsHero';
import { HomeStatusBanner } from '@/src/features/home/components/HomeStatusBanner';
import { HOME_MEAL_SLOTS, type HomeMealSlot } from '@/src/features/home/data/homeFeed';
import { buildHomeView, homeBannerState } from '@/src/features/home/utils/homeViewModel';
import { ONBOARDING_START_ROUTE } from '@/src/features/auth/utils/postAuthRoute';
import { useDayLog } from '@/src/features/meal-log/data/dayLogStore';
import { useAccessToken } from '@/src/features/meal-log/hooks/useAccessToken';
import { nutritionApi } from '@/src/lib/api/nutritionApi';
import { localDateKey, slotEntries } from '@/src/features/meal-log/utils/mealLogViewModel';
import { useProfile } from '@/src/features/profile/context/ProfileContext';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useTheme } from '@/src/theme/ThemeContext';
import { safeNavigate, safePush } from '@/src/utils/safeNavigation';

/**
 * Home feed — reference redesign (hero stats + meal slots), driven by the
 * signed-in user's profile and server-calculated targets.
 */
export function HomeFeedScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const profileState = useProfile();
  const { profile, targets, refresh } = profileState;
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), today.getDate());
  });

  const planStatus = usePlanStatus({
    enabled: profileState.status === 'ready' && !profileState.fromCache,
    onboardingCompletedAt: profile?.onboardingCompletedAt ?? null,
  });
  const refreshPlan = planStatus.refresh;
  const dateKey = localDateKey(selectedDate);
  const dayLog = useDayLog(dateKey);
  const refreshDay = dayLog.refresh;

  const { refreshControl } = usePullToRefresh(async () => {
    const today = new Date();
    setSelectedDate(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
    await Promise.all([refresh({ force: true }), refreshPlan(), refreshDay()]);
  });

  useFocusEffect(
    useCallback(() => {
      void refresh();
      void refreshPlan();
      void refreshDay();
    }, [refresh, refreshPlan, refreshDay]),
  );

  const { plan, imageToken } = planStatus;
  const accessToken = useAccessToken();
  const meals = useMemo(
    () =>
      HOME_MEAL_SLOTS.map((meal) => {
        const slot = mealSlotView(meal.id, plan, targets?.calories ?? null);
        const logged = slotEntries(dayLog.day, meal.id);
        // What was eaten wins; then the plan's own photo; then a photo of the planned dish.
        const loggedFood = logged.entries.at(-1)?.food;
        const plannedTitle = plan?.status === 'ready' ? plan.plan?.nutrition?.meals.find((m) => m.slot === meal.id)?.title : undefined;
        const photo = loggedFood?.imageUrl
          ? { uri: loggedFood.imageUrl }
          : loggedFood && accessToken
            ? nutritionApi.foodPhotoSource(loggedFood.name, accessToken)
            : slot.imagePath && imageToken
              ? aiApi.planImageSource(slot.imagePath, imageToken)
              : plannedTitle && accessToken
                ? nutritionApi.foodPhotoSource(plannedTitle, accessToken)
                : null;
        const subtitle = logged.entries.length
          ? `Logged ${logged.kcal} kcal · ${logged.entries.length} ${logged.entries.length === 1 ? 'item' : 'items'}`
          : slot.subtitle;
        return { meal, subtitle, photo };
      }),
    [plan, imageToken, targets?.calories, dayLog.day, accessToken],
  );
  const routine = useMemo(() => routineItems(plan), [plan]);
  const mealsHeight = Math.min(420, Math.max(220, meals.length * 96));

  const view = useMemo(
    () => (profile && targets ? buildHomeView({ profile, targets }) : null),
    [profile, targets],
  );
  const banner = homeBannerState(profileState);

  const dateLabel = useMemo(() => formatHomeDateLabel(selectedDate), [selectedDate]);

  const shiftDay = (delta: number) => {
    setSelectedDate((current) => {
      const next = new Date(current);
      next.setDate(current.getDate() + delta);
      return next;
    });
  };

  const openMealLog = (meal: HomeMealSlot) => {
    safePush({
      pathname: '/meal-log',
      params: { meal: meal.title, slot: meal.id, date: dateKey },
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={colors.statusBar} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 12) + 120 },
        ]}
        showsVerticalScrollIndicator={false}
        bounces
        refreshControl={refreshControl}
      >
        <HomeStatsHero
          topInset={Math.max(insets.top, 12)}
          view={view}
          eaten={dayLog.day?.totals ?? null}
          onSeeStats={() => {
            safePush('/stats');
          }}
        />

        <HomeStatusBanner
          state={banner}
          onRetry={() => void refresh({ force: true })}
          onFinishOnboarding={() => safeNavigate(ONBOARDING_START_ROUTE)}
        />

        {view?.notes.map((note) => (
          <Text key={note} style={[styles.note, { color: colors.textMuted }]}>
            {note}
          </Text>
        ))}

        <HomeActivityCards waterMl={targets?.waterMl ?? null} />

        <HomeDateNav
          label={dateLabel}
          onPrev={() => shiftDay(-1)}
          onNext={() => shiftDay(1)}
        />

        <View style={[styles.mealsScroller, { maxHeight: mealsHeight }]}>
          <ScrollView
            contentContainerStyle={styles.mealsList}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            bounces
            decelerationRate="normal"
            scrollEventThrottle={16}
            overScrollMode="never"
          >
            {meals.map(({ meal, subtitle, photo }) => (
              <HomeMealPlanCard
                key={meal.id}
                meal={meal}
                subtitle={subtitle}
                photo={photo}
                onPress={openMealLog}
              />
            ))}
          </ScrollView>
        </View>

        <HomeDailyRoutine items={routine} />
      </ScrollView>

      <AiChatFab onPress={() => safeNavigate('/ai-chat')} />
    </View>
  );
}

function formatHomeDateLabel(date: Date) {
  const today = new Date();
  const isToday =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();

  const month = date.toLocaleString('en-US', { month: 'short' }).toLowerCase();
  const day = date.getDate();

  if (isToday) {
    return `Today, ${month} ${day}`;
  }

  const weekday = date.toLocaleString('en-US', { weekday: 'short' });
  return `${weekday}, ${month} ${day}`;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: 0,
  },
  note: {
    marginHorizontal: 22,
    marginTop: 2,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
  mealsScroller: {
    flexGrow: 0,
    marginTop: 4,
  },
  mealsList: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 14,
  },
});
