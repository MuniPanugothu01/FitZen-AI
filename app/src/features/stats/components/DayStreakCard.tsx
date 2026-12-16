import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Check } from 'lucide-react-native';
import {
  STREAK_COUNT,
  STREAK_DAYS,
} from '@/src/features/stats/data/statsFeed';
import { useTheme } from '@/src/theme/ThemeContext';

const STREAK_ORANGE = '#F5A623';
const STREAK_ORANGE_SOFT = '#F7B84A';

/**
 * Day streak card — count, flame, weekday circles.
 */
export function DayStreakCard() {
  const { colors } = useTheme();

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.topRow}>
        <View style={styles.titleRow}>
          <Text style={styles.count}>{STREAK_COUNT}</Text>
          <Text style={styles.title}>Day Streak</Text>
        </View>
        <Image
          source={require('../../../../assets/images/stats/streak-flame-clear.png')}
          contentFit="contain"
          style={styles.flame}
        />
      </View>

      <View style={styles.weekRow}>
        {STREAK_DAYS.map((day) => (
          <View key={day.key} style={styles.dayCol}>
            <Text
              style={[
                styles.dayLabel,
                { color: colors.textMuted },
                day.active && styles.dayLabelActive,
              ]}
            >
              {day.key}
            </Text>
            <View
              style={[
                styles.circle,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                },
                day.completed && styles.circleDone,
              ]}
            >
              {day.completed ? (
                <Check size={14} color="#FFFFFF" strokeWidth={3} />
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  count: {
    fontSize: 34,
    lineHeight: 40,
    fontFamily: 'Inter_700Bold',
    color: STREAK_ORANGE,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Inter_700Bold',
    color: STREAK_ORANGE_SOFT,
  },
  flame: {
    width: 56,
    height: 56,
    marginTop: -4,
  },
  weekRow: {
    marginTop: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayCol: {
    alignItems: 'center',
    gap: 10,
    width: 36,
  },
  dayLabel: {
    fontSize: 13,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
  dayLabelActive: {
    color: STREAK_ORANGE,
    fontFamily: 'Inter_600SemiBold',
  },
  circle: {
    width: 30,
    height: 30,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleDone: {
    backgroundColor: STREAK_ORANGE,
    borderColor: STREAK_ORANGE,
  },
});
