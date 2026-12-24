import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, ChevronLeft } from 'lucide-react-native';
import { DayStreakCard } from '@/src/features/stats/components/DayStreakCard';
import { GoalProgressChart } from '@/src/features/stats/components/GoalProgressChart';
import { ProgressGallery } from '@/src/features/stats/components/ProgressGallery';
import { StatsInsightsSection } from '@/src/features/stats/components/StatsInsightsSection';
import { StatsRangeTabs } from '@/src/features/stats/components/StatsRangeTabs';
import { StatsDailyGoalCard } from '@/src/features/stats/components/StatsDailyGoalCard';
import { StatsStreakCard } from '@/src/features/stats/components/StatsStreakCard';
import { WeightCard } from '@/src/features/stats/components/WeightCard';
import type { RangeKey } from '@/src/features/stats/data/statsFeed';
import { usePullToRefresh } from '@/src/hooks/usePullToRefresh';
import { useTheme } from '@/src/theme/ThemeContext';
import { isMediaPickerAvailable, pickLibraryImage } from '@/src/features/media/utils/pickMedia';
import { uploadMedia } from '@/src/features/media/utils/uploadMedia';
import { describeApiError } from '@/src/lib/api/errors';

/**
 * Stats / Progress — streak, weight, goal chart, or Pinterest gallery.
 */
export function StatsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const [range, setRange] = useState<RangeKey>('90d');
  const [galleryKey, setGalleryKey] = useState(0);
  const showGallery = range === 'gallery';
  const { refreshControl, refreshKey } = usePullToRefresh();

  async function addProgressPhoto() {
    try {
      if (!isMediaPickerAvailable()) {
        Alert.alert('Photo picker unavailable', 'Install a development build that includes the photo library.');
        return;
      }
      const picked = await pickLibraryImage();
      if (!picked) return;
      await uploadMedia(picked, { category: 'progress_image', purpose: 'front' });
      setGalleryKey((value) => value + 1);
      Alert.alert('Progress photo saved');
    } catch (err) {
      Alert.alert('Could not upload photo', describeApiError(err));
    }
  }

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: Math.max(insets.top, 10),
        },
      ]}
    >
      <StatusBar style={colors.statusBar} />

      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)/home');
            }
          }}
          hitSlop={12}
          style={styles.backBtn}
        >
          <ChevronLeft
            size={22}
            color={colors.text}
            strokeWidth={isDark ? 1.75 : 2}
          />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Progress
        </Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom:
              Math.max(insets.bottom, 16) + (showGallery ? 140 : 120),
          },
        ]}
        showsVerticalScrollIndicator={false}
        bounces
        refreshControl={refreshControl}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open workout habit"
          onPress={() => router.push('/habit-workout')}
        >
          <DayStreakCard />
        </Pressable>
        <View style={styles.gap} />
        <WeightCard />
        <View style={styles.gap} />
        <StatsRangeTabs value={range} onChange={setRange} />
        <View style={styles.gap} />

        {showGallery ? (
          <ProgressGallery reloadKey={galleryKey + refreshKey} />
        ) : (
          <>
            <GoalProgressChart key={refreshKey} />

            <View style={styles.afterGoal}>
              <View style={styles.topInsightRow}>
                <StatsStreakCard />
                <StatsDailyGoalCard />
              </View>

              <View style={styles.gap} />
              <StatsInsightsSection />
            </View>
          </>
        )}
      </ScrollView>

      {showGallery ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add progress photo"
          onPress={() => void addProgressPhoto()}
          style={[
            styles.cameraFab,
            {
              bottom: Math.max(insets.bottom, 16) + 18,
              backgroundColor: colors.inverse,
              borderColor: isDark
                ? 'rgba(255,255,255,0.18)'
                : 'rgba(0,0,0,0.08)',
            },
          ]}
        >
          <Camera
            size={24}
            color={isDark ? '#111111' : '#FFFFFF'}
            strokeWidth={2.2}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    lineHeight: 22,
    fontFamily: 'Inter_700Bold',
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  gap: {
    height: 14,
  },
  afterGoal: {
    marginTop: 16,
  },
  topInsightRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  cameraFab: {
    position: 'absolute',
    right: 18,
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
    zIndex: 40,
  },
});
