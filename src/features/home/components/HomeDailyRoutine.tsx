import { StyleSheet, Text, View } from 'react-native';
import { CalendarCheck } from 'lucide-react-native';
import { useTheme } from '@/src/theme/ThemeContext';
import type { ThemeColors } from '@/src/theme/tokens';

/**
 * Daily Routine section. Routines and streaks are not stored by any service
 * yet, so this shows an empty state instead of sample items.
 */
export function HomeDailyRoutine() {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.heading}>Daily Routine</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <CalendarCheck size={22} color={colors.textMuted} strokeWidth={2} />
        </View>
        <View style={styles.copy}>
          <Text style={styles.title}>No routines yet</Text>
          <Text style={styles.sub}>Routines from your plan will appear here.</Text>
        </View>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors, isDark: boolean) {
  return StyleSheet.create({
    wrap: {
      paddingHorizontal: 20,
      marginTop: 8,
      marginBottom: 8,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    heading: {
      fontSize: 20,
      lineHeight: 26,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 76,
      borderRadius: 999,
      backgroundColor: isDark ? colors.card : '#FFFFFF',
      paddingVertical: 12,
      paddingLeft: 12,
      paddingRight: 18,
      gap: 12,
      borderWidth: isDark ? 1 : 0,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOpacity: isDark ? 0 : 0.05,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: isDark ? 0 : 2,
    },
    iconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? colors.chip : '#F2F4F5',
    },
    copy: {
      flex: 1,
      gap: 3,
    },
    title: {
      fontSize: 15,
      lineHeight: 20,
      fontFamily: 'Inter_700Bold',
      color: colors.text,
    },
    sub: {
      fontSize: 13,
      lineHeight: 17,
      fontFamily: 'Inter_400Regular',
      color: colors.textMuted,
    },
  });
}
