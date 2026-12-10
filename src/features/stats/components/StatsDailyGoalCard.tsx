import { StyleSheet, Text, View } from 'react-native';
import { INSIGHT_DAILY_GOAL } from '@/src/features/stats/data/statsFeed';
import { useTheme } from '@/src/theme/ThemeContext';

const LIME = '#D0FD3E';
const TRACK_DARK = 'rgba(255,255,255,0.12)';

/**
 * Daily Goal card — weekly avg %, progress bar, On track!
 */
export function StatsDailyGoalCard() {
  const { colors, isDark } = useTheme();
  const progress = INSIGHT_DAILY_GOAL.percent / 100;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDark ? colors.card : '#FFFFFF',
          borderColor: colors.border,
          borderWidth: isDark ? 1 : 0,
          shadowOpacity: isDark ? 0 : 0.06,
          elevation: isDark ? 0 : 3,
        },
      ]}
    >
      <Text style={[styles.label, { color: colors.textMuted }]}>Daily goal</Text>

      <View style={styles.valueRow}>
        <Text style={[styles.pct, { color: colors.text }]}>
          {INSIGHT_DAILY_GOAL.percent}%
        </Text>
        <Text style={[styles.avgRest, { color: colors.textMuted }]}>
          {' '}
          of weekly avg
        </Text>
      </View>

      <View
        style={[
          styles.track,
          { backgroundColor: isDark ? TRACK_DARK : '#ECECEC' },
        ]}
      >
        <View
          style={[
            styles.fill,
            {
              width: `${Math.round(progress * 100)}%`,
              backgroundColor: LIME,
            },
          ]}
        />
      </View>

      <Text style={styles.caption}>{INSIGHT_DAILY_GOAL.caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    height: 118,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    justifyContent: 'space-between',
    minWidth: 0,
  },
  label: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_500Medium',
  },
  valueRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
  },
  pct: {
    fontSize: 28,
    lineHeight: 32,
    fontFamily: 'Inter_700Bold',
  },
  avgRest: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_500Medium',
  },
  track: {
    marginTop: 2,
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  caption: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_600SemiBold',
    color: LIME,
  },
});