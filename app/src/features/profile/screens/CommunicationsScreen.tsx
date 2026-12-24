import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const ROWS = [
  {
    title: 'WhatsApp',
    detail: 'Reports & Insights, Marketing & Offers',
    icon: 'whatsapp' as const,
  },
  {
    title: 'Email',
    detail: 'Health Content, Reports & Insights, M...',
    icon: 'email' as const,
  },
  {
    title: 'SMS',
    detail: 'Reports & Insights, Marketing & Offers',
    icon: 'sms' as const,
  },
];

/** Communications list matching the WhatsApp, Email, and SMS reference. */
export function CommunicationsScreen() {
  const insets = useSafeAreaInsets();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/app-settings');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={{ height: insets.top, backgroundColor: '#FFFFFF' }} />
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={10} onPress={goBack} style={styles.backBtn}>
          <BackArrow />
        </Pressable>
        <Text style={styles.title}>Communications</Text>
      </View>

      <View style={styles.list}>
        {ROWS.map((row) => (
          <View key={row.title} style={styles.row}>
            <ChannelIcon name={row.icon} />
            <View style={styles.copy}>
              <Text style={styles.rowTitle}>{row.title}</Text>
              <Text style={styles.rowDetail} numberOfLines={1}>
                {row.detail}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function BackArrow() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path d="M19 12H5M12 19l-7-7 7-7" stroke="#111111" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

function ChannelIcon({ name }: { name: 'whatsapp' | 'email' | 'sms' }) {
  if (name === 'whatsapp') {
    return (
      <View style={[styles.icon, { backgroundColor: '#E7F8EE' }]}>
        <Svg width={22} height={22} viewBox="0 0 24 24">
          <Path
            d="M12 3.2a8.3 8.3 0 0 0-7.1 12.6L4 20.8l5.2-1.4A8.3 8.3 0 1 0 12 3.2Z"
            fill="#25D366"
          />
          <Path
            d="M9.2 8.4c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .5.4l.7 1.7c.1.2 0 .4-.1.6l-.4.5c-.1.1-.1.3 0 .5.4.7 1.1 1.4 1.9 1.8.2.1.4.1.5 0l.6-.5c.2-.1.4-.1.6 0l1.6.8c.2.1.3.3.3.5 0 .8-.4 1.5-1.1 1.8-.6.3-1.4.3-2.6-.2-2.3-1-4-3-4.6-5.2-.3-1.1 0-1.9.9-2.3Z"
            fill="#FFFFFF"
          />
        </Svg>
      </View>
    );
  }
  if (name === 'email') {
    return (
      <View style={[styles.icon, { backgroundColor: '#EEEEEE' }]}>
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Rect x={3} y={6} width={18} height={13} rx={2} fill="#4A4A4A" />
          <Path d="M4 8l8 6 8-6" stroke="#FFFFFF" strokeWidth={1.6} fill="none" />
        </Svg>
      </View>
    );
  }
  return (
    <View style={[styles.icon, { backgroundColor: '#E8F3FF' }]}>
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 3v-3H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" fill="#4DA3F0" />
        <Circle cx={9} cy={11} r={1} fill="#FFFFFF" />
        <Circle cx={12} cy={11} r={1} fill="#FFFFFF" />
        <Circle cx={15} cy={11} r={1} fill="#FFFFFF" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 16,
    backgroundColor: '#FFFFFF',
  },
  backBtn: { width: 24, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { marginLeft: 18, fontSize: 20, lineHeight: 24, fontWeight: '400', color: '#5E5E5E' },
  list: { paddingTop: 18, paddingHorizontal: 20 },
  row: { minHeight: 72, flexDirection: 'row', alignItems: 'center' },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, marginLeft: 16 },
  rowTitle: { fontSize: 16, lineHeight: 20, fontWeight: '500', color: '#3A3A3A' },
  rowDetail: { marginTop: 3, fontSize: 13, lineHeight: 17, color: '#8A8A8A' },
});
