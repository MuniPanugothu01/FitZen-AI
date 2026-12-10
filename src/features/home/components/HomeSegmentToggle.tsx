import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/src/constants/colors';
import type { HomeSegment } from '@/src/features/home/data/homeFeed';

type Props = {
  value: HomeSegment;
  onChange: (value: HomeSegment) => void;
};

export function HomeSegmentToggle({ value, onChange }: Props) {
  return (
    <View style={styles.track}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: value === 'today' }}
        onPress={() => onChange('today')}
        style={[styles.pill, value === 'today' && styles.pillActive]}
      >
        <Text style={[styles.label, value === 'today' && styles.labelActive]}>
          Today
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: value === 'progress' }}
        onPress={() => onChange('progress')}
        style={[styles.pill, value === 'progress' && styles.pillActive]}
      >
        <Text
          style={[styles.label, value === 'progress' && styles.labelActive]}
        >
          Progress
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: colors.white,
    borderRadius: 999,
    padding: 5,
    gap: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  pill: {
    minWidth: 118,
    height: 42,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  pillActive: {
    backgroundColor: '#111111',
  },
  label: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    color: '#A0A0A0',
  },
  labelActive: {
    color: colors.white,
  },
});
