import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Flame, Timer } from 'lucide-react-native';
import type { WorkoutPlanItem } from '@/src/features/workout/data/workoutPlanSeed';
import { useTheme } from '@/src/theme/ThemeContext';
import { safePush } from '@/src/utils/safeNavigation';

type Props = {
  item: WorkoutPlanItem;
};

/**
 * All Set summary card language — layout unchanged; image + surface follow theme.
 */
export function WorkoutDayCard({ item }: Props) {
  const { isDark, colors } = useTheme();
  const image = isDark ? item.images.dark : item.images.light;

  const openDetail = () => {
    safePush({
      pathname: '/workout-detail',
      params: { id: item.id },
    });
  };

  const panel = isDark ? '#141414' : '#FFFFFF';
  const gradient = isDark
    ? ([
        '#141414',
        'rgba(20,20,20,0.96)',
        'rgba(20,20,20,0.4)',
        'rgba(20,20,20,0)',
      ] as const)
    : ([
        '#FFFFFF',
        'rgba(255,255,255,0.96)',
        'rgba(255,255,255,0.45)',
        'rgba(255,255,255,0)',
      ] as const);

  const titleColor = isDark ? '#FFFFFF' : colors.text;
  const mutedColor = isDark ? 'rgba(255,255,255,0.55)' : colors.textMuted;
  const categoryColor = isDark ? 'rgba(255,255,255,0.42)' : colors.textMuted;
  const chipBg = isDark ? 'rgba(255,255,255,0.12)' : colors.chip;
  const chipText = isDark ? '#FFFFFF' : colors.text;
  const borderColor = isDark ? 'rgba(255,255,255,0.08)' : colors.border;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.dayLabel} ${item.title}`}
      onPress={openDetail}
      style={[styles.card, { backgroundColor: panel, borderColor }]}
    >
      <Image
        key={isDark ? 'dark' : 'light'}
        source={image}
        contentFit={item.images.fit ?? 'cover'}
        contentPosition={item.images.position ?? 'right center'}
        recyclingKey={`${item.id}-${isDark ? 'd' : 'l'}`}
        style={styles.image}
      />
      <LinearGradient
        colors={[...gradient]}
        locations={[0, 0.4, 0.68, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.copy}>
        {item.category ? (
          <Text style={[styles.category, { color: categoryColor }]}>
            {item.category}
          </Text>
        ) : null}

        <Text style={[styles.title, { color: titleColor }]}>{item.title}</Text>
        <Text
          style={[
            styles.dayLabel,
            { color: mutedColor, marginBottom: item.recovery ? 0 : 10 },
          ]}
        >
          {item.dayLabel}
        </Text>

        {!item.recovery &&
        item.durationMin != null &&
        item.caloriesKcal != null ? (
          <View style={styles.metaRow}>
            <View style={[styles.metaChip, { backgroundColor: chipBg }]}>
              <Timer size={11} color={chipText} strokeWidth={2.3} />
              <Text style={[styles.metaText, { color: chipText }]}>
                {item.durationMin} min
              </Text>
            </View>
            <View style={[styles.metaChip, { backgroundColor: chipBg }]}>
              <Flame size={11} color="#F5A623" fill="#F5A623" strokeWidth={2} />
              <Text style={[styles.metaText, { color: chipText }]}>
                {item.caloriesKcal} kcal
              </Text>
            </View>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 148,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
  },
  image: {
    ...StyleSheet.absoluteFill,
    left: '26%',
  },
  copy: {
    flex: 1,
    justifyContent: 'center',
    maxWidth: '58%',
    paddingVertical: 16,
    paddingLeft: 18,
    paddingRight: 8,
    zIndex: 2,
  },
  category: {
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.6,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 5,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 20,
    lineHeight: 25,
    fontFamily: 'Inter_700Bold',
  },
  dayLabel: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_500Medium',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 26,
    paddingHorizontal: 9,
    borderRadius: 999,
  },
  metaText: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_600SemiBold',
  },
});
