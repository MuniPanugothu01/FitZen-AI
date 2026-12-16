import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { WorkoutDayCard } from '@/src/features/workout/components/WorkoutDayCard';
import {
  WORKOUT_PLAN_BY_WEEK,
  WORKOUT_WEEKS,
  type WorkoutWeekId,
} from '@/src/features/workout/data/workoutPlanSeed';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

/**
 * Workout Plan — shown in the Workout tab (and optional stack route).
 */
export function WorkoutPlanScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [week, setWeek] = useState<WorkoutWeekId>('week1');

  const items = useMemo(() => WORKOUT_PLAN_BY_WEEK[week], [week]);
  const { refreshControl } = usePullToRefresh();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/home');
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 10) }]}>
      <StatusBar style={colors.statusBar} />

      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={goBack}
          hitSlop={10}
          style={styles.backBtn}
        >
          <ChevronLeft size={22} color={colors.text} strokeWidth={2.4} />
        </Pressable>
        <Text style={styles.topTitle}>Workout Plan</Text>
        <View style={styles.topSpacer} />
      </View>

      <View style={styles.weeksWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.weeksRow}
        >
          {WORKOUT_WEEKS.map((item) => {
            const active = week === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setWeek(item.id)}
                style={[
                  styles.weekPill,
                  active ? styles.weekPillActive : styles.weekPillIdle,
                ]}
              >
                <Text
                  style={[
                    styles.weekText,
                    active ? styles.weekTextActive : styles.weekTextIdle,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: Math.max(insets.bottom, 12) + 120 },
        ]}
      >
        {items.map((item) => (
          <WorkoutDayCard key={item.id} item={item} />
        ))}
      </ScrollView>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      marginBottom: 14,
    },
    backBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.chip,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topTitle: {
      flex: 1,
      textAlign: 'center',
      fontSize: 20,
      lineHeight: 26,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    topSpacer: {
      width: 42,
    },
    weeksWrap: {
      marginBottom: 16,
      paddingVertical: 4,
    },
    weeksRow: {
      paddingHorizontal: 16,
      gap: 10,
      alignItems: 'center',
      paddingVertical: 4,
    },
    weekPill: {
      height: 42,
      paddingHorizontal: 20,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weekPillActive: {
      backgroundColor: colors.primary,
    },
    weekPillIdle: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    weekText: {
      fontSize: 14,
      lineHeight: 18,
      includeFontPadding: false,
      textAlignVertical: 'center',
      fontFamily: 'Inter_600SemiBold',
    },
    weekTextActive: {
      color: colors.primaryForeground,
    },
    weekTextIdle: {
      color: colors.textMuted,
    },
    list: {
      paddingHorizontal: 16,
      gap: 16,
    },
  });
}
