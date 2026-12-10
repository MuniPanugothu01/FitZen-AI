import { StyleSheet, Text, View } from 'react-native';
import type { HomeMacro } from '@/src/features/home/utils/homeViewModel';

const PLACEHOLDER: { id: string; label: string }[] = [
  { id: 'carbs', label: 'Carbs' },
  { id: 'protein', label: 'Protein' },
  { id: 'fat', label: 'Fat' },
];

/**
 * Three translucent macro cards under the calorie gauge, showing daily
 * targets. Intake is not tracked yet, so the bars stay empty.
 */
export function HomeMacroPills({ macros }: { macros: HomeMacro[] | null }) {
  const items = macros ?? PLACEHOLDER.map((m) => ({ ...m, goalG: null as number | null }));
  return (
    <View style={styles.row}>
      {items.map((macro) => (
        <View key={macro.id} style={styles.card} accessibilityLabel={`${macro.label} target ${macro.goalG ?? 'loading'} grams`}>
          <Text style={styles.label}>{macro.label}</Text>
          <View style={styles.track} />
          <Text style={styles.value}>{macro.goalG == null ? '—' : `${macro.goalG} g target`}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
  },
  card: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255,255,255,0.38)',
  },
  label: {
    fontSize: 13,
    lineHeight: 16,
    fontFamily: 'Inter_600SemiBold',
    color: '#1B2A2F',
  },
  track: {
    marginTop: 10,
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.55)',
    overflow: 'hidden',
  },
  value: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_500Medium',
    color: '#1B2A2F',
  },
});
