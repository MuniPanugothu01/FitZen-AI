import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Clock3 } from 'lucide-react-native';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

type RoutineItem = {
  id: string;
  title: string;
  streak: string;
  duration: string;
  icon: number;
  iconBg: string;
};

const ROUTINES: RoutineItem[] = [
  {
    id: 'meditate',
    title: 'Meditate and relax.',
    streak: 'Streak 5 days',
    duration: '20 Min',
    icon: require('../../../../assets/images/home/routine/meditate.png'),
    iconBg: '#E4F3FC',
  },
  {
    id: 'water',
    title: 'Drink a glass of water.',
    streak: 'Streak 2 days',
    duration: '5 Min',
    icon: require('../../../../assets/images/home/routine/water.png'),
    iconBg: '#F0E9FA',
  },
];

type Props = {
  onSeeAll?: () => void;
};

/**
 * Daily Routine list — header + pill cards matching reference icons.
 */
export function HomeDailyRoutine({ onSeeAll }: Props) {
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
        {ROUTINES.map((item) => (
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
                    ? item.id === 'meditate'
                      ? 'rgba(107,182,232,0.18)'
                      : 'rgba(176,138,217,0.18)'
                    : item.iconBg,
                },
              ]}
            >
              <Image
                source={item.icon}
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
