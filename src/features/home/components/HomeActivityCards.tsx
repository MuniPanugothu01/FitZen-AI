import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { Droplets, Footprints } from 'lucide-react-native';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

const STEPS_ORANGE = '#F08A3A';
const STEPS_ORANGE_SOFT = '#FDE6D4';
const WATER_BLUE = '#4EA0E0';
const WATER_BLUE_SOFT = '#D8ECFA';

const RING_SIZE = 58;
const RING_STROKE = 6;

/**
 * Daily Steps + Drink Water cards — matches reference side-by-side layout.
 * Intake is not tracked yet, so both read 0; the water goal comes from the
 * server's daily targets.
 */
export function HomeActivityCards({ waterMl }: { waterMl?: number | null }) {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);
  const water = waterGoal(waterMl);

  return (
    <View style={styles.row}>
      <View style={[styles.card, styles.stepsCard]}>
        <View pointerEvents="none" style={styles.stepsWatermarkWrap}>
          <Footprints
            size={120}
            color={isDark ? 'rgba(240,138,58,0.14)' : 'rgba(240,138,58,0.11)'}
            strokeWidth={1.4}
          />
        </View>

        <View style={styles.topRow}>
          <View
            style={[
              styles.iconCircle,
              {
                backgroundColor: isDark
                  ? 'rgba(240,138,58,0.22)'
                  : STEPS_ORANGE_SOFT,
              },
            ]}
          >
            <Footprints size={18} color={STEPS_ORANGE} strokeWidth={2.2} />
          </View>
          <Text style={styles.cardTitle}>Daily Steps</Text>
        </View>

        <View style={styles.bottomRow}>
          <View style={styles.statBlock}>
            <Text style={styles.statValue}>0</Text>
            <Text style={styles.statLabel}>Steps</Text>
          </View>
          <StepsProgressRing progress={0} />
        </View>
      </View>

      <View style={[styles.card, styles.waterCard]}>
        <WaterWavesWatermark isDark={isDark} />

        <View style={styles.topRow}>
          <View
            style={[
              styles.iconCircle,
              {
                backgroundColor: isDark
                  ? 'rgba(78,160,224,0.22)'
                  : WATER_BLUE_SOFT,
              },
            ]}
          >
            <Droplets size={18} color={WATER_BLUE} strokeWidth={2.2} />
          </View>
          <Text style={styles.cardTitle}>Drink Water</Text>
        </View>

        <View style={styles.bottomRow}>
          <View style={styles.statBlock}>
            <Text style={styles.statValue}>{water ? `0/${water.glasses}` : '0'}</Text>
            <Text style={styles.statLabel}>{water ? `Glasses · ${water.litres} L` : 'Glass'}</Text>
          </View>
          <WaterSparkline />
        </View>
      </View>
    </View>
  );
}

const GLASS_ML = 250;

export function waterGoal(waterMl?: number | null) {
  if (!waterMl || waterMl <= 0) return null;
  return { glasses: Math.ceil(waterMl / GLASS_ML), litres: (waterMl / 1000).toFixed(1) };
}

function StepsProgressRing({ progress }: { progress: number }) {
  const { isDark } = useTheme();
  const size = RING_SIZE;
  const stroke = RING_STROKE;
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = c * (1 - clamped);
  const pct = Math.round(clamped * 100);

  return (
    <View style={ringStyles.wrap}>
      <Svg width={size} height={size}>
        <Circle
          cx={cx}
          cy={cy}
          r={r}
          stroke={isDark ? 'rgba(255,255,255,0.12)' : '#E8E8E8'}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={cx}
          cy={cy}
          r={r}
          stroke={STEPS_ORANGE}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${cx}, ${cy}`}
        />
      </Svg>
      <Text style={[ringStyles.pct, isDark && ringStyles.pctDark]}>{pct}%</Text>
    </View>
  );
}

/** Faint wave watermark behind Drink Water card (reference). */
function WaterWavesWatermark({ isDark }: { isDark: boolean }) {
  const w = 110;
  const h = 56;
  const line =
    'M 2 38 C 14 36, 20 28, 30 26 C 42 22, 48 34, 60 28 C 72 22, 80 10, 94 8 C 100 7, 106 12, 108 16';
  const fill = `${line} L 108 56 L 2 56 Z`;
  const stroke = isDark ? 'rgba(78,160,224,0.35)' : WATER_BLUE;
  const fillOp = isDark ? 0.12 : 0.2;

  return (
    <View pointerEvents="none" style={watermarkStyles.wrap}>
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id="waterWatermarkFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={WATER_BLUE} stopOpacity={fillOp} />
            <Stop offset="100%" stopColor={WATER_BLUE} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        <Path d={fill} fill="url(#waterWatermarkFill)" />
        <Path
          d={line}
          stroke={stroke}
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={isDark ? 0.55 : 0.45}
        />
      </Svg>
    </View>
  );
}

const watermarkStyles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: 4,
    bottom: 8,
    opacity: 0.9,
  },
});

function WaterSparkline() {
  const w = 78;
  const h = 48;
  // Wave-style path matching reference: dip → rise → soft crest → slight fall
  const line =
    'M 1 36 C 8 36, 12 30, 18 28 C 26 24, 30 34, 38 30 C 46 26, 50 12, 58 10 C 64 8, 70 14, 76 18';
  const fill = `${line} L 76 48 L 1 48 Z`;

  return (
    <View style={sparkStyles.wrap}>
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id="waterFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={WATER_BLUE} stopOpacity="0.42" />
            <Stop offset="55%" stopColor={WATER_BLUE} stopOpacity="0.16" />
            <Stop offset="100%" stopColor={WATER_BLUE} stopOpacity="0.02" />
          </LinearGradient>
        </Defs>
        <Path d={fill} fill="url(#waterFill)" />
        <Path
          d={line}
          stroke={WATER_BLUE}
          strokeWidth={2.4}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={58} cy={10} r={3.8} fill={WATER_BLUE} />
        <Circle cx={58} cy={10} r={1.6} fill="#FFFFFF" />
      </Svg>
    </View>
  );
}

const ringStyles = StyleSheet.create({
  wrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pct: {
    position: 'absolute',
    fontSize: 13,
    lineHeight: 16,
    fontFamily: 'Inter_700Bold',
    color: '#1A1A1A',
  },
  pctDark: {
    color: '#FFFFFF',
  },
});

const sparkStyles = StyleSheet.create({
  wrap: {
    width: 78,
    height: 48,
    justifyContent: 'flex-end',
  },
});

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: 12,
      paddingHorizontal: 20,
      marginTop: 18,
      marginBottom: 10,
    },
    card: {
      flex: 1,
      minHeight: 148,
      borderRadius: 24,
      backgroundColor: isDark ? colors.card : '#FFFFFF',
      paddingTop: 14,
      paddingBottom: 14,
      paddingHorizontal: 14,
      overflow: 'hidden',
      borderWidth: isDark ? 1 : 0,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOpacity: isDark ? 0 : 0.06,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: isDark ? 0 : 3,
      justifyContent: 'space-between',
    },
    stepsCard: {},
    waterCard: {},
    stepsWatermarkWrap: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    iconCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitle: {
      flex: 1,
      fontSize: 15,
      lineHeight: 19,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    bottomRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      marginTop: 18,
    },
    statBlock: {
      gap: 2,
      paddingBottom: 2,
    },
    statValue: {
      fontSize: 18,
      lineHeight: 22,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    statLabel: {
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
    },
  });
}
