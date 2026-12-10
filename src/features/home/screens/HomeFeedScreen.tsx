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
import { HomeStatsHero } from '@/src/features/home/components/HomeStatsHero';
import { HomeStatusBanner } from '@/src/features/home/components/HomeStatusBanner';
import { HOME_MEAL_SLOTS, type HomeMealSlot } from '@/src/features/home/data/homeFeed';
import { buildHomeView, homeBannerState } from '@/src/features/home/utils/homeViewModel';
import { ONBOARDING_START_ROUTE } from '@/src/features/auth/utils/postAuthRoute';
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

  const { refreshControl } = usePullToRefresh(async () => {
    const today = new Date();
    setSelectedDate(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
    await refresh({ force: true });
  });

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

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
      params: { meal: meal.title },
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

        <HomeActivityCards />

        <HomeDateNav
          label={dateLabel}
          onPrev={() => shiftDay(-1)}
          onNext={() => shiftDay(1)}
        />

        <View style={styles.mealsList}>
          {HOME_MEAL_SLOTS.map((meal) => (
            <HomeMealPlanCard key={meal.id} meal={meal} onPress={openMealLog} />
          ))}
        </View>

        <HomeDailyRoutine />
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
  mealsList: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 14,
  },
});
