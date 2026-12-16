import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { Plus } from 'lucide-react-native';
import type { HomeMealSlot } from '@/src/features/home/data/homeFeed';
import { useTheme } from '@/src/theme/ThemeContext';

type Props = {
  meal: HomeMealSlot;
  /** Plan meal and budget, or the recommended budget before a plan exists. */
  subtitle: string;
  /** AI photo of the planned meal; the slot's default photo is used without one. */
  photo?: ImageSource | null;
  onPress?: (meal: HomeMealSlot) => void;
};

const ICON_SIZE = 64;

/**
 * Reference meal row — circular food thumb, title + plan line, plus action to log.
 */
export function HomeMealPlanCard({ meal, subtitle, photo: requested, onPress }: Props) {
  const { colors, isDark } = useTheme();
  const [failed, setFailed] = useState<ImageSource | null>(null);
  const photo = requested && requested !== failed ? requested : null;
  const cutout = isDark && !photo;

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
            source={photo ?? (isDark ? meal.imageDark : meal.image)}
            placeholder={photo ? (isDark ? meal.imageDark : meal.image) : undefined}
            contentFit={cutout ? 'contain' : 'cover'}
            transition={photo ? 200 : undefined}
            style={[
              styles.iconImage,
              cutout && styles.iconImageDark,
            ]}
            recyclingKey={`${meal.id}-${photo ? 'photo' : isDark ? 'dark' : 'light'}`}
            onError={() => {
              if (photo) setFailed(photo);
            }}
          />
        </View>

        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.text }]}>{meal.title}</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={2}>
            {subtitle}
          </Text>
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Add ${meal.title}`}
        onPress={() => onPress?.(meal)}
        style={({ pressed }) => [
          styles.actionBtn,
          { backgroundColor: colors.primary },
          pressed && { opacity: 0.85 },
        ]}
      >
        <Plus size={22} color={colors.primaryForeground} strokeWidth={2.4} />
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
