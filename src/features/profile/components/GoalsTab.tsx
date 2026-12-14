import { StyleSheet, Text, View } from 'react-native';
import { Target } from 'lucide-react-native';
import type { ProfileResponse } from '@fitzen/contracts';
import { formatWeight, GOAL_LABELS, profileDetailSections } from '@/src/features/profile/utils/profileFormat';
import type { ThemeColors } from '@/src/theme/tokens';

/** The user's goal, body stats and server-calculated daily targets. */
export function GoalsTab({
  response,
  fromCache,
  colors,
}: {
  response: ProfileResponse | null;
  fromCache: boolean;
  colors: ThemeColors;
}) {
  const styles = createStyles(colors);
  if (!response) {
    return (
      <View style={styles.card}>
        <Text style={styles.muted}>Your goals appear here once your profile is loaded.</Text>
      </View>
    );
  }
  const { profile } = response;
  const toGo = profile.targetWeightKg - profile.weightKg;
  const toGoText =
    Math.abs(toGo) < 0.05
      ? 'At your target weight'
      : `${toGo > 0 ? '+' : '−'}${formatWeight(Math.abs(toGo), profile.unitSystem)} to go`;

  return (
    <View style={styles.wrap}>
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <Target size={20} color={colors.primaryForeground} strokeWidth={2.4} />
        </View>
        <View style={styles.heroCopy}>
          <Text style={styles.heroLabel}>Your goal</Text>
          <Text style={styles.heroTitle}>{GOAL_LABELS[profile.fitnessGoal]}</Text>
          <Text style={styles.heroSub}>
            {formatWeight(profile.weightKg, profile.unitSystem)} → {formatWeight(profile.targetWeightKg, profile.unitSystem)} · {toGoText}
          </Text>
        </View>
      </View>

      {profileDetailSections(response, { fromCache }).map((section) => (
        <View key={section.title} style={styles.card}>
          <Text style={styles.sectionTitle}>{section.title}</Text>
          {section.rows.map((row, i) => (
            <View key={row.label} style={[styles.row, i > 0 && styles.rowDivider]}>
              <Text style={styles.rowLabel}>{row.label}</Text>
              <Text style={styles.rowValue}>{row.value}</Text>
            </View>
          ))}
        </View>
      ))}
      <Text style={styles.note}>Targets are calculated by FitZen from your profile. They are general guidance, not medical advice.</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { gap: 12 },
    hero: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      padding: 16,
      borderRadius: 24,
      backgroundColor: colors.primary,
    },
    heroIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255,255,255,0.55)',
    },
    heroCopy: { flex: 1 },
    heroLabel: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter_500Medium', color: colors.primaryForeground, opacity: 0.7 },
    heroTitle: { fontSize: 20, lineHeight: 26, fontFamily: 'Inter_700Bold', color: colors.primaryForeground },
    heroSub: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter_600SemiBold', color: colors.primaryForeground },
    card: { backgroundColor: colors.card, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12 },
    sectionTitle: { fontSize: 15, lineHeight: 20, fontFamily: 'Inter_700Bold', color: colors.text, marginBottom: 4 },
    row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 10 },
    rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    rowLabel: { fontSize: 14, lineHeight: 19, fontFamily: 'Inter_400Regular', color: colors.textMuted },
    rowValue: { flexShrink: 1, textAlign: 'right', fontSize: 14, lineHeight: 19, fontFamily: 'Inter_600SemiBold', color: colors.text },
    muted: { fontSize: 14, lineHeight: 19, fontFamily: 'Inter_500Medium', color: colors.textMuted, textAlign: 'center', paddingVertical: 20 },
    note: { fontSize: 12, lineHeight: 17, fontFamily: 'Inter_400Regular', color: colors.textMuted, paddingHorizontal: 4 },
  });
}
