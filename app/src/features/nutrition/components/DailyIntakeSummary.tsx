import { StyleSheet, Text, View } from 'react-native';
import { Droplet, Drumstick, Flame, Target, Wheat } from 'lucide-react-native';
import type { MealSection } from '@/src/features/nutrition/data/mealsTimelineSeed';
import { useProfile } from '@/src/features/profile/context/ProfileContext';
import { useTheme } from '@/src/theme/ThemeContext';

const CARB_COLOR = '#34C759';
const PROTEIN_COLOR = '#FF9F0A';
const FAT_COLOR = '#0A84FF';

type Props = {
  sections: MealSection[];
  dateLabel: string;
};

function formatNumber(value: number) {
  return value.toLocaleString('en-US');
}

/**
 * End-of-day summary — total kcal vs goal with progress bar and macro split.
 */
export function DailyIntakeSummary({ sections, dateLabel }: Props) {
  const { colors, isDark } = useTheme();
  const { targets } = useProfile();

  const meals = sections.flatMap((s) => s.meals);
  const totals = meals.reduce(
    (acc, m) => ({
      kcal: acc.kcal + m.kcal,
      carbs: acc.carbs + m.carbs,
      protein: acc.protein + m.protein,
      fat: acc.fat + m.fat,
    }),
    { kcal: 0, carbs: 0, protein: 0, fat: 0 },
  );

  const goal = targets?.calories ?? 0;
  const progress = goal ? Math.min(1, totals.kcal / goal) : 0;
  const percent = goal ? Math.round((totals.kcal / goal) * 100) : 0;
  const remaining = goal - totals.kcal;
  const over = remaining < 0;
  const isToday = dateLabel === 'Today';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={[styles.iconBubble, { backgroundColor: colors.primary }]}>
          <Flame size={18} color={colors.primaryForeground} strokeWidth={2.4} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.eyebrow, { color: colors.textMuted }]}>
            {isToday ? "Today's intake" : `Intake · ${dateLabel}`}
          </Text>
          <Text style={[styles.headline, { color: colors.text }]}>
            {isToday ? "You've taken " : 'You took '}
            <Text style={styles.headlineStrong}>
              {formatNumber(totals.kcal)} kcal
            </Text>
          </Text>
        </View>
        <View style={[styles.percentPill, { backgroundColor: colors.chip }]}>
          <Text style={[styles.percentText, { color: colors.text }]}>
            {percent}%
          </Text>
        </View>
      </View>

      <View style={[styles.track, { backgroundColor: colors.track }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${Math.max(progress * 100, 3)}%`,
              backgroundColor: over ? colors.danger : colors.primary,
            },
          ]}
        />
      </View>

      <View style={styles.metaRow}>
        <Text style={[styles.metaText, { color: colors.textMuted }]}>
          {over
            ? `${formatNumber(Math.abs(remaining))} kcal over your goal`
            : `${formatNumber(remaining)} kcal left`}
        </Text>
        <View style={styles.goalRow}>
          <Target size={12} color={colors.textMuted} strokeWidth={2.2} />
          <Text style={[styles.metaText, { color: colors.textMuted }]}>
            Goal {goal ? formatNumber(goal) : '—'} kcal
          </Text>
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.macroRow}>
        <MacroStat
          Icon={Wheat}
          color={CARB_COLOR}
          label="Carbs"
          value={totals.carbs}
          goal={targets?.carbsG ?? 0}
        />
        <MacroStat
          Icon={Drumstick}
          color={PROTEIN_COLOR}
          label="Protein"
          value={totals.protein}
          goal={targets?.proteinG ?? 0}
        />
        <MacroStat
          Icon={Droplet}
          color={FAT_COLOR}
          label="Fat"
          value={totals.fat}
          goal={targets?.fatG ?? 0}
        />
      </View>

      <Text style={[styles.footnote, { color: colors.textMuted }]}>
        Based on {meals.length} {meals.length === 1 ? 'meal' : 'meals'} on your
        timeline
      </Text>
    </View>
  );
}

function MacroStat({
  Icon,
  color,
  label,
  value,
  goal,
}: {
  Icon: typeof Wheat;
  color: string;
  label: string;
  value: number;
  goal: number;
}) {
  const { colors } = useTheme();
  const progress = goal ? Math.min(1, value / goal) : 0;

  return (
    <View style={styles.macro}>
      <View style={styles.macroHead}>
        <Icon size={12} color={color} strokeWidth={2.4} />
        <Text style={[styles.macroLabel, { color: colors.textMuted }]}>
          {label}
        </Text>
      </View>
      <Text style={[styles.macroValue, { color: colors.text }]}>
        {value}
        <Text style={[styles.macroGoal, { color: colors.textMuted }]}>
          {' '}
          / {goal || '—'}g
        </Text>
      </Text>
      <View style={[styles.macroTrack, { backgroundColor: colors.track }]}>
        <View
          style={[
            styles.macroFill,
            {
              width: `${Math.max(progress * 100, 4)}%`,
              backgroundColor: color,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
    marginTop: 10,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  flex: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
  headline: {
    marginTop: 2,
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'Inter_500Medium',
  },
  headlineStrong: {
    fontFamily: 'Inter_700Bold',
  },
  percentPill: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_700Bold',
  },
  track: {
    marginTop: 16,
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 5,
  },
  metaRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_500Medium',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 14,
  },
  macroRow: {
    flexDirection: 'row',
    gap: 14,
  },
  macro: {
    flex: 1,
  },
  macroHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  macroLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_500Medium',
  },
  macroValue: {
    marginTop: 4,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: 'Inter_700Bold',
  },
  macroGoal: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
  },
  macroTrack: {
    marginTop: 6,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  macroFill: {
    height: '100%',
    borderRadius: 3,
  },
  footnote: {
    marginTop: 14,
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
});
