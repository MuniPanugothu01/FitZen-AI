import { StyleSheet, Text, View } from 'react-native';
import type { HomeMacro } from '@/src/features/home/utils/homeViewModel';

const PLACEHOLDER: { id: string; label: string; goalG: number | null }[] = [
  { id: 'carbs', label: 'Carbs', goalG: null },
  { id: 'protein', label: 'Protein', goalG: null },
  { id: 'fat', label: 'Fat', goalG: null },
];

/**
 * Three translucent macro cards under the calorie gauge: eaten (from the food
 * log) / daily target.
 */
export function HomeMacroPills({ macros, eaten }: { macros: HomeMacro[] | null; eaten?: Partial<Record<HomeMacro['id'], number>> }) {
  const items = macros ?? PLACEHOLDER;
  return (
    <View style={styles.row}>
      {items.map((macro) => {
        const current = Math.round(eaten?.[macro.id as HomeMacro['id']] ?? 0);
        const ratio = macro.goalG ? Math.min(1, current / macro.goalG) : 0;
        return (
          <View key={macro.id} style={styles.card}>
            <Text style={styles.label}>{macro.label}</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.max(8, ratio * 100)}%` }]} />
            </View>
            <Text style={styles.value}>
              {current}/{macro.goalG ?? '—'} g
            </Text>
          </View>
        );
      })}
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
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#1B2A2F',
  },
  value: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 15,
    fontFamily: 'Inter_500Medium',
    color: '#1B2A2F',
  },
});
