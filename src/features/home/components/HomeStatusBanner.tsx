import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { CloudOff, RefreshCw, TriangleAlert } from 'lucide-react-native';
import type { HomeBannerState } from '@/src/features/home/utils/homeViewModel';
import { useTheme } from '@/src/theme/ThemeContext';

type Props = {
  state: HomeBannerState;
  onRetry: () => void;
  onFinishOnboarding: () => void;
};

/** One-line status under the hero: loading, failure with retry, offline copy, or onboarding not finished. */
export function HomeStatusBanner({ state, onRetry, onFinishOnboarding }: Props) {
  const { colors, isDark } = useTheme();
  if (state.kind === 'none') return null;

  const surface = { backgroundColor: isDark ? colors.card : '#FFFFFF', borderColor: colors.border };

  if (state.kind === 'loading') {
    return (
      <View style={[styles.banner, surface]} accessibilityLiveRegion="polite">
        <ActivityIndicator size="small" color={colors.text} />
        <Text style={[styles.text, { color: colors.text }]}>Loading your profile…</Text>
      </View>
    );
  }

  if (state.kind === 'missing') {
    return (
      <View style={[styles.banner, surface]}>
        <Text style={[styles.text, { color: colors.text }]}>Finish setting up your profile to see your targets.</Text>
        <Pressable accessibilityRole="button" onPress={onFinishOnboarding} hitSlop={8} style={[styles.action, { backgroundColor: colors.primary }]}>
          <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Continue</Text>
        </Pressable>
      </View>
    );
  }

  const Icon = state.kind === 'stale' ? CloudOff : TriangleAlert;
  return (
    <View style={[styles.banner, surface]} accessibilityLiveRegion="polite">
      <Icon size={18} color={colors.textMuted} strokeWidth={2} />
      <Text style={[styles.text, { color: colors.text }]}>{state.message}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retry"
        onPress={onRetry}
        hitSlop={8}
        style={[styles.action, { backgroundColor: colors.primary }]}
      >
        <RefreshCw size={14} color={colors.primaryForeground} strokeWidth={2.4} />
        <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Retry</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  text: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  actionText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_700Bold',
  },
});
