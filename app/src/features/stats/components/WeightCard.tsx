import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowUpRight, Droplets } from 'lucide-react-native';
import {
  CURRENT_WEIGHT,
  GOAL_WEIGHT,
} from '@/src/features/stats/data/statsFeed';
import { useTheme } from '@/src/theme/ThemeContext';

type Props = {
  onLogWeight?: () => void;
};

/**
 * Current weight card with Log Weight CTA and goal bar.
 */
export function WeightCard({ onLogWeight }: Props) {
  const { colors } = useTheme();
  const progress = Math.min(
    1,
    Math.max(0.05, (CURRENT_WEIGHT - GOAL_WEIGHT + 8) / 16),
  );

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.topRow}>
        <View style={styles.left}>
          <View style={[styles.iconBubble, { backgroundColor: colors.chip }]}>
            <Droplets size={22} color={colors.text} strokeWidth={2.2} />
          </View>
          <View>
            <Text style={[styles.weight, { color: colors.text }]}>
              {CURRENT_WEIGHT} Kg
            </Text>
            <Text style={[styles.sub, { color: colors.textMuted }]}>
              My Weight
            </Text>
          </View>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Log weight"
          activeOpacity={0.85}
          onPress={onLogWeight}
        >
          <View style={[styles.logBtn, { backgroundColor: colors.chip }]}>
            <Text style={[styles.logText, { color: colors.text }]}>
              Log Weight
            </Text>
            <ArrowUpRight size={12} color={colors.text} strokeWidth={2.4} />
          </View>
        </TouchableOpacity>
      </View>

      <View style={styles.goalRow}>
        <Text style={[styles.goalLabel, { color: colors.text }]}>Goal</Text>
        <Text style={[styles.goalValue, { color: colors.text }]}>
          {GOAL_WEIGHT} kg
        </Text>
      </View>

      <View style={[styles.track, { backgroundColor: colors.track }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${progress * 100}%`,
              backgroundColor: colors.primary,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 18,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBubble: {
    width: 48,
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weight: {
    fontSize: 20,
    lineHeight: 24,
    fontFamily: 'Inter_700Bold',
  },
  sub: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 16,
    fontFamily: 'Inter_400Regular',
  },
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  logText: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  goalRow: {
    marginTop: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalLabel: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
  },
  goalValue: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  track: {
    marginTop: 10,
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
