import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Check, Plus } from 'lucide-react-native';
import type { HomeMealPlanItem } from '@/src/features/home/data/homeFeed';
import { useTheme } from '@/src/theme/ThemeContext';

type Props = {
  meal: HomeMealPlanItem;
  onToggle?: (id: string) => void;
  onPress?: (meal: HomeMealPlanItem) => void;
};

const ICON_SIZE = 64;

/**
 * Reference meal row — circular food thumb, title + range, plus / check action.
 */
export function HomeMealPlanCard({ meal, onToggle, onPress }: Props) {
  const completed = meal.completed;
  const { colors, isDark } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDark ? colors.card : '#FFFFFF',
          borderColor: colors.border,
          shadowOpacity: isDark ? 0 : 0.08,
          elevation: isDark ? 0 : 4,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${meal.title}`}
        onPress={() => onPress?.(meal)}
        style={styles.mainHit}
      >
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: isDark ? colors.chip : '#F4F4F4',
            },
          ]}
        >
          <Image
            source={isDark ? meal.imageDark : meal.image}
            contentFit={isDark ? 'contain' : 'cover'}
            style={[
              styles.iconImage,
              isDark && styles.iconImageDark,
            ]}
            recyclingKey={`${meal.id}-${isDark ? 'dark' : 'light'}`}
          />
        </View>

        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.text }]}>{meal.title}</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            Recommended: {meal.recommendedMin} — {meal.recommendedMax} kcal
          </Text>
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          completed ? `Mark ${meal.title} incomplete` : `Add ${meal.title}`
        }
        accessibilityState={{ checked: completed }}
        onPress={() => onToggle?.(meal.id)}
        style={({ pressed }) => [
          styles.actionBtn,
          { backgroundColor: colors.primary },
          pressed && { opacity: 0.85 },
        ]}
      >
        {completed ? (
          <Check
            size={22}
            color={colors.primaryForeground}
            strokeWidth={2.8}
          />
        ) : (
          <Plus size={22} color={colors.primaryForeground} strokeWidth={2.4} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    paddingVertical: 14,
    paddingLeft: 12,
    paddingRight: 14,
    shadowColor: '#000000',
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    borderWidth: 1,
  },
  mainHit: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  iconWrap: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  iconImage: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_SIZE / 2,
    backgroundColor: 'transparent',
  },
  iconImageDark: {
    width: ICON_SIZE - 10,
    height: ICON_SIZE - 10,
    borderRadius: (ICON_SIZE - 10) / 2,
  },
  copy: {
    flex: 1,
    marginLeft: 12,
    marginRight: 10,
    minWidth: 0,
  },
  title: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: 'Inter_700Bold',
  },
  sub: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 17,
    fontFamily: 'Inter_400Regular',
  },
  actionBtn: {
    width: 46,
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
