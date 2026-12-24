import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { ReminderPhoneHero } from '@/src/features/reminders/components/ReminderPhoneHero';
import { safePush } from '@/src/utils/safeNavigation';

const CTA = '#1F6B5C';

/**
 * Reminders intro — matches the reference: large phone hero, hairline,
 * centered headline + body, then footer hint + allow button.
 */
export function RemindersIntroScreen() {
  const insets = useSafeAreaInsets();

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/settings');
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 6) }]}>
      <StatusBar style="dark" />

      <View style={styles.topBar}>
        <View style={styles.topSpacer} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={close}
          style={styles.closeBtn}
          hitSlop={10}
        >
          <X size={22} color="#222222" strokeWidth={2.2} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <ReminderPhoneHero />

        <View style={styles.rule} />

        <Text style={styles.title}>Turn On Alarms & Reminders for Timely Health Alerts!</Text>
        <Text style={styles.subtitle}>
          With reminders for workouts, hydration & more, be 2x more likely to stay on top of your
          health routine.
        </Text>
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.footerRule} />
        <Text style={styles.hint}>You can adjust these settings later</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Allow Setting Reminders"
          onPress={() => safePush('/reminders-permission')}
          style={styles.cta}
        >
          <Text style={styles.ctaText}>Allow Setting Reminders</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
    minHeight: 40,
    zIndex: 2,
  },
  topSpacer: {
    flex: 1,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    paddingHorizontal: 16,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(0,0,0,0.14)',
    marginTop: 4,
    marginBottom: 22,
    marginHorizontal: 8,
  },
  title: {
    textAlign: 'center',
    color: '#222222',
    fontSize: 22,
    lineHeight: 30,
    fontFamily: 'Inter_700Bold',
    paddingHorizontal: 12,
  },
  subtitle: {
    marginTop: 12,
    textAlign: 'center',
    color: '#7A7A7A',
    fontSize: 14,
    lineHeight: 21,
    fontFamily: 'Inter_400Regular',
    paddingHorizontal: 18,
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 10,
  },
  footerRule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(0,0,0,0.1)',
    marginBottom: 14,
  },
  hint: {
    textAlign: 'center',
    color: '#4A4A4A',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
    marginBottom: 14,
  },
  cta: {
    minHeight: 54,
    borderRadius: 12,
    backgroundColor: CTA,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 21,
    fontFamily: 'Inter_700Bold',
  },
});
