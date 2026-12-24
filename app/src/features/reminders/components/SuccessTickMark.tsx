import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Green from Success.json fill [0.318, 0.8, 0.149] */
const GREEN = '#51CC26';
/** Check path from Success.json verts, scaled into 56×56 */
const CHECK_D = 'M 18.4 27.2 L 26.2 33.9 L 40.7 19';
const PATH_LEN = 32;

type Props = { size?: number };

/**
 * Animated success tick — same timing/shape as Success.json Lottie,
 * built with Reanimated + SVG so it works without a native Lottie rebuild.
 */
export function SuccessTickMark({ size = 112 }: Props) {
  const scale = useSharedValue(0);
  const trim = useSharedValue(PATH_LEN);

  useEffect(() => {
    // Circle pop: 0 → 1.11 → 1 (frames 0–19 @ 48fps ≈ 400ms)
    scale.value = withSequence(
      withTiming(1.114, { duration: 250, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 145, easing: Easing.inOut(Easing.quad) }),
    );
    // Check draw: starts ~frame 19, trims to 86%
    trim.value = withDelay(
      400,
      withTiming(PATH_LEN * 0.14, {
        duration: 250,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [scale, trim]);

  const circleProps = useAnimatedProps(() => ({
    // ponytail: scale via r — Circle has no transform prop on all RN SVG builds
    r: 24.23 * scale.value,
  }));

  const pathProps = useAnimatedProps(() => ({
    strokeDashoffset: trim.value,
  }));

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 56 56">
        <AnimatedCircle
          cx={28}
          cy={28}
          animatedProps={circleProps}
          fill={GREEN}
        />
        <AnimatedPath
          d={CHECK_D}
          stroke="#FFFFFF"
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          strokeDasharray={`${PATH_LEN} ${PATH_LEN}`}
          animatedProps={pathProps}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
