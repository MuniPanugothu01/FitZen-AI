import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/src/theme/ThemeContext';

type Props = {
  label: string;
  onPrev?: () => void;
  onNext?: () => void;
};

/**
 * Date navigator — arrows around calendar + "Today, jul 19".
 */
export function HomeDateNav({ label, onPrev, onNext }: Props) {
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous day"
        onPress={onPrev}
        hitSlop={12}
        style={styles.arrow}
      >
        <ChevronLeft size={22} color={colors.text} strokeWidth={2.2} />
      </Pressable>

      <View style={styles.center}>
        <CalendarDays size={18} color={colors.text} strokeWidth={2} />
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next day"
        onPress={onNext}
        hitSlop={12}
        style={styles.arrow}
      >
        <ChevronRight size={22} color={colors.text} strokeWidth={2.2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingVertical: 10,
  },
  arrow: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    fontSize: 16,
    lineHeight: 20,
    fontFamily: 'Inter_600SemiBold',
  },
});
