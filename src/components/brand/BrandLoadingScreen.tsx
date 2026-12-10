import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { APP_NAME, APP_TAGLINE } from '@/src/constants/app';
import { colors } from '@/src/constants/colors';

const LOGO_ICON = require('../../../assets/brand/logo-icon.png');

type Props = {
  /** Reserved for future native video splash; photo pulse is used now. */
  useVideo?: boolean;
};

/**
 * Professional FitZen AI launch loading — logo pulse on black.
 */
export function BrandLoadingScreen(_props: Props) {
  const scale = useSharedValue(1);
  const glow = useSharedValue(0.55);

  useEffect(() => {
    scale.value = withRepeat(
      withTiming(1.06, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
    glow.value = withRepeat(
      withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [glow, scale]);

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: 0.75 + glow.value * 0.25,
  }));

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.logoWrap, logoStyle]}>
        <Image source={LOGO_ICON} contentFit="contain" style={styles.logo} />
      </Animated.View>

      <Text style={styles.name}>{APP_NAME}</Text>
      <Text style={styles.tagline}>{APP_TAGLINE}</Text>

      <View style={styles.dots}>
        <View style={[styles.dot, styles.dotActive]} />
        <View style={styles.dot} />
        <View style={styles.dot} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  logoWrap: {
    width: 168,
    height: 168,
    borderRadius: 36,
    overflow: 'hidden',
    marginBottom: 22,
    borderWidth: 1,
    borderColor: 'rgba(226,241,99,0.28)',
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  name: {
    fontSize: 28,
    lineHeight: 34,
    fontFamily: 'Inter_700Bold',
    color: colors.primary,
    letterSpacing: -0.4,
  },
  tagline: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: 'Inter_400Regular',
    color: colors.muted,
    textAlign: 'center',
  },
  dots: {
    marginTop: 28,
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: colors.progressInactiveDark,
  },
  dotActive: {
    backgroundColor: colors.primary,
    width: 18,
  },
});
