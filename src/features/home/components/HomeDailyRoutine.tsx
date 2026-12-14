import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Clock3 } from 'lucide-react-native';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

/** `kind` picks the reference icon: workouts use the activity icon, habits the water icon. */
export type RoutineItem = {
  id: string;
  title: string;
  /** Second line (session focus, or a habit note). */
  streak: string;
  duration: string;
  kind: 'workout' | 'habit';
};

const ICONS = {
  workout: {
    icon: require('../../../../assets/images/home/routine/meditate.png'),
    iconBg: '#E4F3FC',
    iconBgDark: 'rgba(107,182,232,0.18)',
  },
  habit: {
    icon: require('../../../../assets/images/home/routine/water.png'),
    iconBg: '#F0E9FA',
    iconBgDark: 'rgba(176,138,217,0.18)',
  },
} as const;

const DEFAULT_ROUTINES: RoutineItem[] = [
  { id: 'meditate', title: 'Meditate and relax.', streak: 'Daily habit', duration: '20 Min', kind: 'workout' },
  { id: 'water', title: 'Drink a glass of water.', streak: 'Daily habit', duration: '5 Min', kind: 'habit' },
];

type Props = {
  /** Routine from the user's plan; the default habits are shown until a plan exists. */
  items?: RoutineItem[] | null;
  onSeeAll?: () => void;
};

/**
 * Daily Routine list — header + pill cards matching reference icons.
 */
export function HomeDailyRoutine({ items, onSeeAll }: Props) {
  const routines = items && items.length > 0 ? items : DEFAULT_ROUTINES;
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.heading}>Daily Routine</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="See all routines"
          onPress={onSeeAll}
          hitSlop={8}
        >
          <Text style={styles.seeAll}>See All</Text>
        </Pressable>
      </View>

      <View style={styles.list}>
        {routines.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={item.title}
            style={styles.card}
          >
            <View
              style={[
                styles.iconCircle,
                {
                  backgroundColor: isDark
                    ? ICONS[item.kind].iconBgDark
                    : ICONS[item.kind].iconBg,
                },
              ]}
            >
              <Image
                source={ICONS[item.kind].icon}
                contentFit="contain"
                style={styles.iconImage}
              />
            </View>

            <View style={styles.copy}>
              <Text style={styles.title} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.streak}>{item.streak}</Text>
            </View>

            <View style={styles.timeCol}>
              <Clock3 size={16} color={colors.textMuted} strokeWidth={2} />
              <Text style={styles.timeText}>{item.duration}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    wrap: {
      paddingHorizontal: 20,
      marginTop: 8,
      marginBottom: 8,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    heading: {
      fontSize: 20,
      lineHeight: 26,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    seeAll: {
      fontSize: 14,
      lineHeight: 18,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
    },
    list: {
      gap: 12,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 76,
      borderRadius: 999,
      backgroundColor: isDark ? colors.card : '#FFFFFF',
      paddingVertical: 12,
      paddingLeft: 12,
      paddingRight: 18,
      gap: 12,
      borderWidth: isDark ? 1 : 0,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOpacity: isDark ? 0 : 0.05,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: isDark ? 0 : 2,
    },
    iconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    iconImage: {
      width: 30,
      height: 30,
    },
    copy: {
      flex: 1,
      gap: 3,
      paddingRight: 4,
    },
    title: {
      fontSize: 15,
      lineHeight: 20,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    streak: {
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_400Regular',
      color: colors.textMuted,
    },
    timeCol: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      minWidth: 44,
    },
    timeText: {
      fontSize: 12,
      lineHeight: 15,
      fontFamily: 'Inter_500Medium',
      color: colors.textMuted,
    },
  });
}
