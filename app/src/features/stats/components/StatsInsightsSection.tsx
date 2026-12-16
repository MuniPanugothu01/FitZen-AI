import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { ArrowDown, Star } from 'lucide-react-native';
import {
  INSIGHT_AVG_CALORIES,
  INSIGHT_BEST_DAY,
  INSIGHT_MACRO_BALANCE,
} from '@/src/features/stats/data/statsFeed';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

const LIME = '#D0FD3E';
/** Shorter than streak/daily goal cards — matches reference. */
const CARD_H = 108;

/**
 * Insights row — compact height, tight text/icon gaps (matches reference).
 */
export function StatsInsightsSection() {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);

  return (
    <View style={styles.wrap}>
      <Text style={styles.heading}>Insights</Text>

      <View style={styles.row}>
        {/* Avg. calories */}
        <View style={[styles.card, styles.avgCard]}>
          <Text style={styles.label}>Avg. calories</Text>
          <View style={styles.avgValueBlock}>
            <Text style={styles.avgNumber} numberOfLines={1}>
              {INSIGHT_AVG_CALORIES.value.toLocaleString('en-US')}
            </Text>
            <Text style={styles.avgKcal}> kcal</Text>
          </View>
          <View style={styles.deltaRow}>
            <ArrowDown size={10} color={LIME} strokeWidth={2.6} />
            <Text style={styles.deltaText}>
              <Text style={styles.deltaHighlight}>
                {INSIGHT_AVG_CALORIES.delta}
              </Text>
              <Text style={styles.deltaMuted}>
                {' '}
                vs last{'\n'}week
              </Text>
            </Text>
          </View>
        </View>

        {/* Macro balance — wider */}
        <View style={[styles.card, styles.macroCard]}>
          <Text style={styles.label}>Macro balance</Text>
          <View style={styles.macroRow}>
            <MacroDonut />
            <View style={styles.legendCol}>
              {INSIGHT_MACRO_BALANCE.map((item) => (
                <View key={item.id} style={styles.legendItem}>
                  <View
                    style={[styles.legendDot, { backgroundColor: item.color }]}
                  />
                  <Text style={styles.legendLabel} numberOfLines={1}>
                    {item.percent}% {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Best day */}
        <View style={[styles.card, styles.bestCard]}>
          <Text style={styles.label}>Best day</Text>
          <View style={styles.starBadge} pointerEvents="none">
            <Star size={11} color="#F5C542" fill="#F5C542" strokeWidth={0} />
          </View>
          <Text style={styles.bestDay} numberOfLines={1}>
            {INSIGHT_BEST_DAY.day}
          </Text>
          <Text style={styles.bestKcal} numberOfLines={1}>
            {INSIGHT_BEST_DAY.kcal.toLocaleString('en-US')} kcal
          </Text>
          <Text style={styles.bestFooter}>{INSIGHT_BEST_DAY.caption}</Text>
        </View>
      </View>
    </View>
  );
}

function MacroDonut() {
  const size = 44;
  const stroke = 8;
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const c = 2 * Math.PI * r;

  let offset = 0;
  const segments = INSIGHT_MACRO_BALANCE.map((item) => {
    const length = (item.percent / 100) * c;
    const seg = { ...item, length, dashOffset: -offset };
    offset += length;
    return seg;
  });

  return (
    <View style={donutStyles.wrap}>
      <Svg width={size} height={size}>
        <G rotation="-90" origin={`${cx}, ${cy}`}>
          {segments.map((seg) => (
            <Circle
              key={seg.id}
              cx={cx}
              cy={cy}
              r={r}
              stroke={seg.color}
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${seg.length} ${c - seg.length}`}
              strokeDashoffset={seg.dashOffset}
              strokeLinecap="butt"
            />
          ))}
        </G>
      </Svg>
    </View>
  );
}

const donutStyles = StyleSheet.create({
  wrap: {
    width: 44,
    height: 44,
    flexShrink: 0,
  },
});

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    wrap: {
      marginTop: 4,
    },
    heading: {
      fontSize: 20,
      lineHeight: 24,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
      marginBottom: 10,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'stretch',
      gap: 8,
    },

    card: {
      height: CARD_H,
      borderRadius: 14,
      paddingTop: 10,
      paddingBottom: 10,
      paddingHorizontal: 10,
      backgroundColor: isDark ? colors.card : '#FFFFFF',
      borderWidth: isDark ? 1 : 0,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOpacity: isDark ? 0 : 0.05,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: isDark ? 0 : 2,
      minWidth: 0,
      overflow: 'hidden',
    },
    avgCard: {
      flex: 0.95,
      // Cluster content at top — no large space-between gaps
      justifyContent: 'flex-start',
    },
    macroCard: {
      flex: 1.45,
      paddingHorizontal: 10,
      justifyContent: 'flex-start',
    },
    bestCard: {
      flex: 0.95,
      justifyContent: 'flex-start',
      position: 'relative',
    },

    label: {
      fontSize: 11,
      lineHeight: 13,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
    },

    /* Avg — tight stack under label */
    avgValueBlock: {
      flexDirection: 'row',
      alignItems: 'baseline',
      marginTop: 6,
      marginBottom: 4,
    },
    avgNumber: {
      fontSize: 16,
      lineHeight: 19,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
      flexShrink: 1,
    },
    avgKcal: {
      fontSize: 11,
      lineHeight: 14,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
    },
    deltaRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 2,
      marginTop: 0,
    },
    deltaText: {
      flexShrink: 1,
      fontSize: 9,
      lineHeight: 11,
      fontFamily: 'Inter_500Medium',
    },
    deltaHighlight: {
      color: LIME,
      fontFamily: 'Inter_600SemiBold',
    },
    deltaMuted: {
      color: colors.textMuted,
      fontFamily: 'Inter_500Medium',
    },

    /* Macro */
    macroRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 8,
      gap: 6,
      flex: 1,
    },
    legendCol: {
      flex: 1,
      minWidth: 0,
      justifyContent: 'center',
      gap: 5,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    legendDot: {
      width: 6,
      height: 6,
      borderRadius: 999,
      flexShrink: 0,
    },
    legendLabel: {
      flexShrink: 1,
      fontSize: 10,
      lineHeight: 12,
      fontFamily: 'Inter_500Medium',
      color: colors.text,
    },

    /* Best day — compact vertical rhythm */
    starBadge: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark
        ? 'rgba(245, 197, 66, 0.18)'
        : 'rgba(245, 197, 66, 0.22)',
    },
    bestDay: {
      marginTop: 6,
      paddingRight: 20,
      fontSize: 16,
      lineHeight: 19,
      fontFamily: 'Inter_700Bold',
      color: LIME,
    },
    bestKcal: {
      marginTop: 2,
      paddingRight: 8,
      fontSize: 11,
      lineHeight: 14,
      fontFamily: 'Inter_600SemiBold',
      color: colors.text,
    },
    bestFooter: {
      marginTop: 6,
      fontSize: 11,
      lineHeight: 13,
      fontFamily: 'Inter_500Medium',
      color: LIME,
    },
  });
}
