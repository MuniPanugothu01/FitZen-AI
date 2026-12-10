import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Line, Path } from 'react-native-svg';
import { Flame } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';
import {
  CALORIE_GOAL,
  CALORIES_REMAINING,
  MACROS,
} from '@/src/features/home/data/homeFeed';

function formatKcal(value: number) {
  return value.toLocaleString('en-US');
}

/** Upper semi-circle in screen coords (y grows down). */
function polar(cx: number, cy: number, r: number, angle: number) {
  return {
    x: cx + r * Math.cos(angle),
    y: cy - r * Math.sin(angle),
  };
}

function arcPath(
  cx: number,
  cy: number,
  r: number,
  from: number,
  to: number,
) {
  const start = polar(cx, cy, r, from);
  const end = polar(cx, cy, r, to);
  const delta = Math.abs(from - to);
  const largeArc = delta > Math.PI ? 1 : 0;
  // sweep 1 = upper arc left→right in SVG
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

/**
 * Reference gauge:
 * - start/end caps are flat (not fully round)
 * - thick vibrant lime on top
 * - light lime band underneath
 * - white bubble at progress tip
 * - grey speedometer ticks inside
 */
function SemiGauge({
  progress,
  width = 300,
}: {
  progress: number;
  width?: number;
}) {
  const stroke = 26;
  const cx = width / 2;
  const cy = width / 2 - 2;
  const radius = (width - stroke) / 2 - 8;
  const lightRadius = radius - 11;
  const clamped = Math.max(0.04, Math.min(0.96, progress));

  const startAngle = Math.PI;
  const endAngle = 0;
  const progressAngle = startAngle - clamped * Math.PI;

  const fullArc = arcPath(cx, cy, radius, startAngle, endAngle);
  const progressArc = arcPath(cx, cy, radius, startAngle, progressAngle);
  // Light lime sits just below the thick top stroke
  const lightArc = arcPath(cx, cy, lightRadius, startAngle, endAngle);
  const lightProgressArc = arcPath(
    cx,
    cy,
    lightRadius,
    startAngle,
    progressAngle,
  );

  const tickCount = 40;
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) => {
    const t = i / tickCount;
    const angle = startAngle - t * Math.PI;
    const isMajor = i % 4 === 0;
    const outerR = lightRadius - 6;
    const innerR = outerR - (isMajor ? 10 : 6);
    const a = polar(cx, cy, innerR, angle);
    const b = polar(cx, cy, outerR, angle);
    return {
      key: `tick-${i}`,
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
      major: isMajor,
    };
  });

  const progressTip = polar(cx, cy, radius, progressAngle);
  const bubbleR = 15;
  const height = cy + 6;

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        {/* Light lime layer under the thick bar */}
        <Path
          d={lightArc}
          stroke="#F3F7D8"
          strokeWidth={18}
          fill="none"
          strokeLinecap="butt"
        />
        <Path
          d={lightProgressArc}
          stroke="#E8F3A8"
          strokeWidth={18}
          fill="none"
          strokeLinecap="butt"
        />

        {/* Grey remaining track — flat start/end (not fully round) */}
        <Path
          d={fullArc}
          stroke="#E8E8E8"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="butt"
        />

        {/* Thick vibrant lime progress on top */}
        <Path
          d={progressArc}
          stroke={colors.primary}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="butt"
        />

        {/* Grey radial ticks below the bar */}
        {ticks.map((tick) => (
          <Line
            key={tick.key}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke={tick.major ? '#B8B8B8' : '#D2D2D2'}
            strokeWidth={tick.major ? 1.7 : 1.25}
            strokeLinecap="round"
          />
        ))}
      </Svg>

      {/* Circle bubble at end of thick progress */}
      <View
        pointerEvents="none"
        style={[
          styles.bubble,
          {
            left: progressTip.x - bubbleR,
            top: progressTip.y - bubbleR,
            width: bubbleR * 2,
            height: bubbleR * 2,
            borderRadius: 999,
          },
        ]}
      >
        <View style={styles.bubbleDot} />
      </View>
    </View>
  );
}

export function CaloriesCard() {
  const consumed = CALORIE_GOAL - CALORIES_REMAINING;
  const progress = consumed / CALORIE_GOAL;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Today Calories</Text>
          <Text style={styles.flameEmoji}>🔥</Text>
        </View>
        <Text style={styles.goalText}>{CALORIE_GOAL} kcal</Text>
      </View>

      <View style={styles.gaugeWrap}>
        <SemiGauge progress={progress} />
        <View style={styles.gaugeCenter}>
          <Flame size={18} color="#111111" fill="#111111" strokeWidth={2} />
          <Text style={styles.remainingLabel}>Remaining</Text>
          <View style={styles.remainingRow}>
            <Text style={styles.remainingValue}>
              {formatKcal(CALORIES_REMAINING)}
            </Text>
            <Text style={styles.remainingUnit}> kcal</Text>
          </View>
        </View>
      </View>

      <View style={styles.macros}>
        {MACROS.map((macro) => (
          <View key={macro.id} style={styles.macroItem}>
            <Image
              source={macro.icon}
              contentFit="contain"
              style={styles.macroIcon}
            />
            <View style={styles.macroCopy}>
              <Text style={styles.macroLabel}>{macro.label}</Text>
              <Text style={styles.macroValue}>
                {macro.current}/{macro.goal}g
              </Text>
            </View>
          </View>
        ))}
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 22,
    backgroundColor: colors.white,
    borderRadius: 28,
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flameEmoji: {
    fontSize: 15,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: '#111111',
  },
  goalText: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
    color: '#A0A0A0',
  },
  gaugeWrap: {
    marginTop: 4,
    alignItems: 'center',
    height: 182,
  },
  gaugeCenter: {
    position: 'absolute',
    top: 58,
    alignItems: 'center',
  },
  remainingLabel: {
    marginTop: 8,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    color: '#A3A3A3',
  },
  remainingRow: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  remainingValue: {
    fontSize: 36,
    lineHeight: 42,
    fontFamily: 'Inter_700Bold',
    color: '#111111',
  },
  remainingUnit: {
    marginBottom: 6,
    marginLeft: 4,
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
    color: '#A3A3A3',
  },
  bubble: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 7,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  bubbleDot: {
    width: 13,
    height: 13,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  macros: {
    marginTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    gap: 6,
  },
  macroItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  macroIcon: {
    width: 42,
    height: 42,
  },
  macroCopy: {
    flexShrink: 1,
    justifyContent: 'center',
  },
  macroLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    color: '#8F8F8F',
  },
  macroValue: {
    marginTop: 1,
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
    color: '#111111',
  },
});
