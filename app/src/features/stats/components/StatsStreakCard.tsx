import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle } from 'react-native-svg';
import { INSIGHT_STREAK } from '@/src/features/stats/data/statsFeed';
import { useTheme } from '@/src/theme/ThemeContext';

const RING_SIZE = 62;
const RING_STROKE = 6.5;
const FLAME_TRACK = 'rgba(240, 180, 60, 0.28)';
const FLAME_PROGRESS = '#F5B942';
const FLAME_GLOW = '#FFCC66';

/**
 * Compact Streak card — left copy, right flame progress dial (reference).
 */
export function StatsStreakCard() {
  const { colors, isDark } = useTheme();
  const size = RING_SIZE;
  const stroke = RING_STROKE;
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, INSIGHT_STREAK.progress));
  const offset = c * (1 - clamped);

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
      <View style={styles.copy}>
        <Text style={[styles.label, { color: colors.textMuted }]}>Streak</Text>
        <View style={styles.valueRow}>
          <Text style={[styles.value, { color: colors.text }]}>
            {INSIGHT_STREAK.days}
          </Text>
          <Text style={[styles.unit, { color: colors.textMuted }]}>days</Text>
        </View>
        <Text
          style={[styles.caption, { color: colors.textMuted }]}
          numberOfLines={1}
        >
          {INSIGHT_STREAK.caption}
        </Text>
      </View>

      <View style={styles.dialWrap}>
        <Svg width={size} height={size} style={styles.dialSvg}>
          <Circle
            cx={cx}
            cy={cy}
            r={r}
            stroke={FLAME_TRACK}
            strokeWidth={stroke}
            fill="none"
          />
          <Circle
            cx={cx}
            cy={cy}
            r={r}
            stroke={FLAME_PROGRESS}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
            rotation="-90"
            origin={`${cx}, ${cy}`}
          />
          <Circle
            cx={cx}
            cy={cy}
            r={r + 1.5}
            stroke={FLAME_GLOW}
            strokeWidth={2}
            fill="none"
            strokeDasharray={`${c * clamped * 0.7} ${c}`}
            strokeDashoffset={0}
            strokeLinecap="round"
            rotation="-90"
            origin={`${cx}, ${cy}`}
            opacity={0.5}
          />
        </Svg>
        <Image
          source={require('../../../../assets/images/stats/streak-flame.png')}
          contentFit="contain"
          style={styles.flame}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    height: 118,
    borderRadius: 18,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    minWidth: 0,
    overflow: 'hidden',
  },
  copy: {
    flex: 1,
    flexShrink: 1,
    paddingRight: 8,
    minWidth: 0,
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_500Medium',
  },
  valueRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  value: {
    fontSize: 28,
    lineHeight: 32,
    fontFamily: 'Inter_700Bold',
  },
  unit: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
  },
  caption: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_400Regular',
  },
  dialWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialSvg: {
    position: 'absolute',
  },
  flame: {
    width: 28,
    height: 28,
  },
});
