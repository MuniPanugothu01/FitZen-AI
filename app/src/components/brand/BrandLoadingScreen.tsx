import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { brandAssets } from '@/src/constants/brandAssets';

const TRACK_WIDTH = 118;
const FILL_WIDTH = 42;

/**
 * Launch splash: full-bleed athlete photo, dark overlay, brand lockup, white loader.
 */
export function BrandLoadingScreen() {
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [progress]);

  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * (TRACK_WIDTH - FILL_WIDTH) }],
  }));

  return (
    <View style={styles.root}>
      <Image
        source={brandAssets.splashHero}
        contentFit="cover"
        contentPosition="center"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(8,12,18,0.42)', 'rgba(8,12,18,0.58)', 'rgba(6,10,16,0.78)']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 28) + 36 }]}>
        <View style={styles.brandRow}>
          <View style={styles.logoTile}>
            <Image source={brandAssets.logoIcon} contentFit="contain" style={styles.logo} />
          </View>
          <View>
            <Text style={styles.title}>ENERGY & PERSISTENCE</Text>
            <Text style={styles.subtitle}>CONQUER ALL THINGS</Text>
          </View>
        </View>

        <View style={styles.track}>
          <Animated.View style={[styles.fill, fillStyle]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#07090d',
  },
  footer: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 28,
  },
  logoTile: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#050505',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 40,
    height: 40,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 18,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 0.6,
  },
  subtitle: {
    marginTop: 3,
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11,
    lineHeight: 14,
    fontFamily: 'Inter_500Medium',
    letterSpacing: 1.4,
  },
  track: {
    width: TRACK_WIDTH,
    height: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.28)',
    overflow: 'hidden',
  },
  fill: {
    width: FILL_WIDTH,
    height: 3,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
});
