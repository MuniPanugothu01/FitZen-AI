import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { useAuth } from '@/src/features/auth/context/AuthContext';

const PAGE = '#F4F4F4';

/** App Version screen matching the reference sections and dividers. */
export function AppVersionScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const code = String(Constants.expoConfig?.android?.versionCode ?? Constants.expoConfig?.ios?.buildNumber ?? '1');

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/app-settings');
  };

  const betaSoon = () => Alert.alert('Beta program', 'The beta program is not open yet.');

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={{ height: insets.top, backgroundColor: PAGE }} />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={10} onPress={goBack} style={styles.backBtn}>
          <BackArrow />
        </Pressable>
        <Text style={styles.title}>App Version</Text>
        <View style={styles.more}>
          <MoreIcon />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.appName}>FitZen AI</Text>
        <Text style={styles.line}>Version: v{version}</Text>
        <Text style={styles.line}>Code: {code}</Text>
        <Text style={styles.line}>User Id: {user?.id ?? '—'}</Text>
        <Text style={styles.line}>Build Timestamp: {Constants.expoConfig?.extra?.buildTimestamp ?? 'local'}</Text>
      </View>
      <View style={styles.divider} />

      <View style={styles.section}>
        <Text style={styles.heading}>Food & Workout Database</Text>
        <Text style={styles.line}>Food DB Version: local, false</Text>
        <Text style={styles.line}>Workout DB Version: local, false</Text>
      </View>
      <View style={styles.divider} />

      <View style={styles.section}>
        <Text style={styles.heading}>Join beta program</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Become a Beta User" onPress={betaSoon}>
          <Text style={styles.line}>Become a Beta User</Text>
        </Pressable>
      </View>
      <View style={styles.divider} />
    </View>
  );
}

function BackArrow() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path d="M19 12H5M12 19l-7-7 7-7" stroke="#111111" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

function MoreIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Circle cx={12} cy={5} r={1.7} fill="#111111" />
      <Circle cx={12} cy={12} r={1.7} fill="#111111" />
      <Circle cx={12} cy={19} r={1.7} fill="#111111" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingLeft: 16,
    paddingRight: 12,
  },
  backBtn: { width: 24, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, marginLeft: 16, fontSize: 20, lineHeight: 24, fontWeight: '700', color: '#111111' },
  more: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  section: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14 },
  appName: { fontSize: 16, lineHeight: 22, color: '#3A3A3A', marginBottom: 10 },
  heading: { fontSize: 16, lineHeight: 22, color: '#2B2B2B', marginBottom: 8 },
  line: { fontSize: 15, lineHeight: 22, color: '#3A3A3A' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: '#D8D8D8' },
});
