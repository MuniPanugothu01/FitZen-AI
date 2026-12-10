import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { ChevronDown } from 'lucide-react-native';
import { colors } from '@/src/constants/colors';
import type { HomeView } from '@/src/features/home/utils/homeViewModel';
import { HomeKcalGauge } from '@/src/features/home/components/HomeKcalGauge';
import { HomeMacroPills } from '@/src/features/home/components/HomeMacroPills';
import { HomeTopHeader } from '@/src/features/home/components/HomeTopHeader';
import { useNotifications } from '@/src/features/notifications/data/notificationsStore';
import { useTheme } from '@/src/theme/ThemeContext';
import { safeNavigate, safePush } from '@/src/utils/safeNavigation';

const CURVE_DEPTH = 48;

type Props = {
  topInset: number;
  /** null while the profile is loading or unavailable. */
  view: HomeView | null;
  onSeeStats?: () => void;
};

/**
 * Lime hero block: header, greeting, BMR/TDEE + calorie target gauge,
 * macro targets, SEE STATS.
 */
export function HomeStatsHero({ topInset, view, onSeeStats }: Props) {
  const { width } = useWindowDimensions();
  const { colors: themeColors } = useTheme();
  const { unreadCount } = useNotifications();
  const curveFill = themeColors.background;

  const openStats = () => {
    if (onSeeStats) {
      onSeeStats();
      return;
    }
    safePush('/stats');
  };

  return (
    <View style={[styles.wrap, { backgroundColor: curveFill }]}>
      <LinearGradient
        colors={['#F4F8C8', colors.primary, colors.primaryDark]}
        locations={[0, 0.45, 1]}
        start={{ x: 0.05, y: 0 }}
        end={{ x: 0.95, y: 1 }}
        style={[styles.gradient, { paddingTop: topInset + 4 }]}
      >
        <HomeTopHeader
          notificationCount={unreadCount}
          onProfilePress={() => safeNavigate('/(tabs)/profile')}
          onNotifyPress={() => safePush('/notifications')}
        />

        <View style={styles.greetingBlock}>
          <Text style={styles.greeting} numberOfLines={1}>
            {view?.greeting ?? ' '}
          </Text>
          <Text style={styles.goalLine} numberOfLines={1}>
            {view?.goalLine ?? ' '}
          </Text>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.sideStat}>
            <Text style={styles.sideLabel}>BMR</Text>
            <Text style={styles.sideValue}>{view?.bmrKcal ?? '—'}</Text>
          </View>

          <HomeKcalGauge caption="Kcal target" value={view?.calorieTarget ?? null} progress={0} />

          <View style={styles.sideStat}>
            <Text style={styles.sideLabel}>TDEE</Text>
            <Text style={styles.sideValue}>{view?.tdeeKcal ?? '—'}</Text>
          </View>
        </View>

        <View style={styles.macros}>
          <HomeMacroPills macros={view?.macros ?? null} />
        </View>

        <View style={{ height: 40 }} />
      </LinearGradient>

      <View style={styles.curveBlock} pointerEvents="box-none">
        <Svg
          width={width}
          height={CURVE_DEPTH}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Path
            d={`M 0 0 Q ${width / 2} ${CURVE_DEPTH * 2} ${width} 0 L ${width} ${CURVE_DEPTH} L 0 ${CURVE_DEPTH} Z`}
            fill={curveFill}
          />
        </Svg>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="See stats"
          onPress={openStats}
          hitSlop={20}
          style={({ pressed }) => [
            styles.seeStatsHit,
            pressed ? { opacity: 0.88 } : null,
          ]}
        >
          <View style={styles.seeStats}>
            <Text style={styles.seeStatsText}>SEE STATS</Text>
            <ChevronDown size={15} color="#FFFFFF" strokeWidth={3} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    zIndex: 2,
    overflow: 'visible',
  },
  gradient: {
    overflow: 'hidden',
  },
  greetingBlock: {
    paddingHorizontal: 22,
    marginTop: 2,
  },
  greeting: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: 'Inter_700Bold',
    color: '#1B2A2F',
  },
  goalLine: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_500Medium',
    color: '#1B2A2F',
    opacity: 0.8,
  },
  statsRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  sideStat: {
    width: 64,
    alignItems: 'center',
  },
  sideLabel: {
    fontSize: 14,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
    color: '#1B2A2F',
  },
  sideValue: {
    marginTop: 4,
    fontSize: 22,
    lineHeight: 28,
    fontFamily: 'Inter_700Bold',
    color: '#1B2A2F',
  },
  macros: {
    marginTop: 18,
  },
  curveBlock: {
    height: CURVE_DEPTH + 28,
    marginTop: -CURVE_DEPTH,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
    zIndex: 30,
    elevation: 30,
  },
  seeStatsHit: {
    zIndex: 40,
    elevation: 40,
  },
  seeStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minWidth: 132,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: '#43A047',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 14,
  },
  seeStatsText: {
    fontSize: 12,
    letterSpacing: 0.7,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
  },
});
