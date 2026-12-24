import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { safePush } from '@/src/utils/safeNavigation';

const PAGE = '#F4F4F4';
const LABEL = '#9A9A9A';
const LINE = '#E6E6E6';

type Item = { label: string; href?: Href; onPress?: () => void };

/**
 * Light settings list matching the App / About / Account reference.
 */
export function AppSettingsScreen() {
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/settings');
  };

  const confirmLogout = () => {
    Alert.alert('Log out?', 'You will need to sign in again to continue.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          if (router.canDismiss()) router.dismissAll();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={{ height: insets.top, backgroundColor: PAGE }} />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={10}
          onPress={goBack}
          style={styles.backBtn}
        >
          <BackArrow />
        </Pressable>
        <Text style={styles.title}>Settings</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 28) }]}
      >
        <Group
          label="App"
          items={[
            { label: 'Communication Settings', href: '/communications' },
            { label: 'Units & Measures', href: '/units-measures' },
            { label: 'Refresh' },
          ]}
        />
        <Group
          label="About"
          items={[
            { label: 'About Us' },
            { label: 'App Version', href: '/app-version' },
            { label: 'Privacy Policy', href: '/privacy' },
            { label: 'Terms of Service', href: '/terms' },
          ]}
        />
        <Group
          label="Account"
          items={[
            { label: 'Help', href: '/help' },
            { label: 'Account' },
            { label: 'Log Out', onPress: confirmLogout },
          ]}
        />
      </ScrollView>
    </View>
  );
}

function BackArrow() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path
        d="M19 12H5M12 19l-7-7 7-7"
        stroke="#111111"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

function Group({ label, items }: { label: string; items: Item[] }) {
  return (
    <View style={styles.group}>
      <Text style={styles.section}>{label}</Text>
      <View style={styles.card}>
        {items.map((item, index) => (
          <View key={item.label}>
            {index > 0 ? <View style={styles.divider} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={
                item.onPress ??
                (item.href
                  ? () => {
                      safePush(item.href as Href);
                    }
                  : undefined)
              }
            >
              <View style={styles.row}>
                <Text style={styles.rowLabel}>{item.label}</Text>
              </View>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: PAGE,
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingLeft: 16,
    paddingRight: 16,
  },
  backBtn: {
    width: 24,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginLeft: 16,
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '600',
    color: '#111111',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 20,
  },
  group: {
    marginBottom: 18,
  },
  section: {
    marginLeft: 6,
    marginBottom: 8,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '400',
    color: LABEL,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
  },
  row: {
    minHeight: 54,
    justifyContent: 'center',
    paddingVertical: 15,
    paddingHorizontal: 20,
    backgroundColor: '#FFFFFF',
  },
  rowLabel: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '400',
    color: '#2B2B2B',
  },
  divider: {
    height: 1,
    backgroundColor: LINE,
    marginLeft: 20,
    marginRight: 16,
  },
});
