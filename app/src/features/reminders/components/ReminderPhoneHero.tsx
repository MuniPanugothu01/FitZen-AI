import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Leaf } from 'lucide-react-native';

/**
 * Reference hero: large black phone, purple→magenta lock screen,
 * notification card centered across the middle of the phone.
 */
export function ReminderPhoneHero() {
  const { width } = useWindowDimensions();
  // Reference crop: phone ~75% of frame width, aspect ~1.31.
  const phoneW = Math.min(320, Math.round(width * 0.76));
  const phoneH = Math.round(phoneW * 1.31);
  const cardW = Math.min(width - 28, Math.round(phoneW * 1.18));
  const frame = Math.max(8, Math.round(phoneW * 0.045));
  const radius = phoneW * 0.155;
  const screenRadius = phoneW * 0.12;

  return (
    <View style={[styles.wrap, { height: phoneH * 0.92 }]}>
      <View
        style={[
          styles.phone,
          {
            width: phoneW,
            height: phoneH,
            borderRadius: radius,
            padding: frame,
          },
        ]}
      >
        <LinearGradient
          colors={['#4A148C', '#AD1457', '#E91E63', '#F48FB1']}
          locations={[0, 0.35, 0.7, 1]}
          start={{ x: 0.3, y: 0 }}
          end={{ x: 0.7, y: 1 }}
          style={[styles.screen, { borderRadius: screenRadius }]}
        >
          <View style={styles.punchHole} />
          <Text style={[styles.dateLine, { fontSize: phoneW * 0.062, marginTop: phoneH * 0.085 }]}>
            Friday, Mar 24
          </Text>
          <Text
            style={[
              styles.timeLine,
              {
                fontSize: phoneW * 0.195,
                lineHeight: phoneW * 0.23,
              },
            ]}
          >
            5:30 PM
          </Text>
        </LinearGradient>
      </View>

      <View
        style={[
          styles.card,
          {
            width: cardW,
            top: phoneH * 0.48,
          },
        ]}
      >
        <View style={styles.appIcon}>
          <View style={styles.appIconInner}>
            <Leaf size={16} color="#E53935" strokeWidth={2.6} fill="#E53935" />
          </View>
        </View>
        <View style={styles.cardCopy}>
          <Text style={styles.cardTitle}>Ready to Sweat it Out?</Text>
          <Text style={styles.cardBody}>It’s time for your today’s workout!</Text>
          <Text style={styles.cardBody}>Stay active, stay fit.</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignItems: 'center',
    overflow: 'hidden',
  },
  phone: {
    backgroundColor: '#0D0D0D',
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 14 },
    elevation: 12,
  },
  screen: {
    flex: 1,
    alignItems: 'center',
    overflow: 'hidden',
  },
  punchHole: {
    position: 'absolute',
    top: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0D0D0D',
  },
  dateLine: {
    color: '#FFFFFF',
    fontFamily: 'Inter_500Medium',
    letterSpacing: 0.2,
  },
  timeLine: {
    marginTop: 2,
    color: '#FFFFFF',
    fontFamily: 'Inter_700Bold',
    letterSpacing: -1,
  },
  card: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 12,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 14,
  },
  appIcon: {
    width: 46,
    height: 46,
    borderRadius: 11,
    backgroundColor: '#E53935',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appIconInner: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardCopy: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    color: '#111111',
    fontSize: 15,
    lineHeight: 19,
    fontFamily: 'Inter_700Bold',
  },
  cardBody: {
    marginTop: 1,
    color: '#8A8A8A',
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_400Regular',
  },
});
