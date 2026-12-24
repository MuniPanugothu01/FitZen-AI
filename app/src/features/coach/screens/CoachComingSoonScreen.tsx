import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { LOGIN_ROUTE } from '@/src/features/auth/utils/launchRoute';

const ROLE_ROUTE = '/role-selection' as const;

/** Coach signup is not open yet. Users who chose Join as Coach land here. */
export function CoachComingSoonScreen() {
  const { status } = useAuth();
  const insets = useSafeAreaInsets();

  if (status === 'restoring') return <View style={styles.root} />;
  if (status === 'signedOut') return <Redirect href={LOGIN_ROUTE} />;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 20) }]}>
      <StatusBar style="light" />
      <Pressable
        onPress={() => router.replace(ROLE_ROUTE)}
        accessibilityRole="button"
        accessibilityLabel="Back to role selection"
        style={styles.back}
      >
        <ChevronLeft color="#E8ECE9" size={22} strokeWidth={2.2} />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      <View style={styles.body}>
        <Text style={styles.kicker}>FitZen AI Coaches</Text>
        <Text style={styles.title}>Coming soon</Text>
        <Text style={styles.copy}>
          Coach accounts are not open yet. You can go back and continue as a user.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#020605', paddingHorizontal: 22 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 2, paddingVertical: 8 },
  backText: { color: '#E8ECE9', fontSize: 15, fontFamily: 'Inter_500Medium' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  kicker: { color: '#C6F53A', fontSize: 14, fontFamily: 'Inter_600SemiBold', marginBottom: 10 },
  title: { color: '#FFFFFF', fontSize: 32, fontFamily: 'Inter_700Bold' },
  copy: {
    color: '#C5C8C6',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 12,
    fontFamily: 'Inter_400Regular',
  },
});
