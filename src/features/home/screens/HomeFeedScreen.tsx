import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AiChatFab } from '@/src/features/home/components/AiChatFab';
import { HomeActivityCards } from '@/src/features/home/components/HomeActivityCards';
import { HomeDailyRoutine } from '@/src/features/home/components/HomeDailyRoutine';
import { HomeDateNav } from '@/src/features/home/components/HomeDateNav';
import { HomeMealPlanCard } from '@/src/features/home/components/HomeMealPlanCard';
import { HomeStatsHero } from '@/src/features/home/components/HomeStatsHero';
import {
  HOME_MEAL_PLAN,
  type HomeMealPlanItem,
} from '@/src/features/home/data/homeFeed';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useTheme } from '@/src/theme/ThemeContext';
import { safeNavigate, safePush } from '@/src/utils/safeNavigation';

/**
 * Home feed — reference redesign (hero stats + meal plan).
 */
export function HomeFeedScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), today.getDate());
  });
  const [meals, setMeals] = useState<HomeMealPlanItem[]>(HOME_MEAL_PLAN);
  const { refreshControl } = usePullToRefresh(() => {
    const today = new Date();
    setSelectedDate(
      new Date(today.getFullYear(), today.getMonth(), today.getDate()),
    );
  });

  const mealsHeight = useMemo(
    () => Math.min(420, Math.max(220, meals.length * 96)),
    [meals.length],
  );

  const dateLabel = useMemo(
    () => formatHomeDateLabel(selectedDate),
    [selectedDate],
  );

  const shiftDay = (delta: number) => {
    setSelectedDate((current) => {
      const next = new Date(current);
      next.setDate(current.getDate() + delta);
      return next;
    });
  };

  const toggleMeal = (id: string) => {
    setMeals((current) =>
      current.map((meal) =>
        meal.id === id ? { ...meal, completed: !meal.completed } : meal,
      ),
    );
  };

  const openMealLog = (meal: HomeMealPlanItem) => {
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
          onSeeStats={() => {
            safePush('/stats');
          }}
        />

        <HomeActivityCards />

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
            {meals.map((meal) => (
              <HomeMealPlanCard
                key={meal.id}
                meal={meal}
                onToggle={toggleMeal}
                onPress={openMealLog}
              />
            ))}
          </ScrollView>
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
