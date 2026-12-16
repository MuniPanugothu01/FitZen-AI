import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import {
  RANGE_OPTIONS,
  type RangeKey,
} from '@/src/features/stats/data/statsFeed';
import { useTheme } from '@/src/theme/ThemeContext';

type Props = {
  value: RangeKey;
  onChange: (key: RangeKey) => void;
};

/**
 * 90 Days / 6 Months / 1 Year / All Time / Gallery selector.
 */
export function StatsRangeTabs({ value, onChange }: Props) {
  const { colors, isDark } = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      bounces={false}
    >
      {RANGE_OPTIONS.map((option) => {
        const active = option.key === value;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.key)}
            style={[
              styles.chip,
              active && { backgroundColor: colors.inverse },
            ]}
          >
            <Text
              style={[
                styles.label,
                { color: colors.textMuted },
                active && {
                  color: isDark ? '#111111' : '#FFFFFF',
                  fontFamily: 'Inter_600SemiBold',
                },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingRight: 4,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  label: {
    fontSize: 13,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
});
