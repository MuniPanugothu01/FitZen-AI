import { Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { safePush } from '@/src/utils/safeNavigation';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '@/src/components/onboarding/BackButton';
import { ContinuePillButton } from '@/src/components/onboarding/ContinuePillButton';
import { DarkProgressDots } from '@/src/components/onboarding/DarkProgressDots';
import { JourneyMetricCallout } from '@/src/components/onboarding/JourneyMetricCallout';
import { APP_NAME } from '@/src/constants/app';
import { colors } from '@/src/constants/colors';
import { markIntroCompleted } from '@/src/features/onboarding/data/introStatus';

const HERO = require('@/assets/images/journey/runner-hero.jpg');

/**
 * Replaces former “Eat Smarter, Feel Better” intro slide.
 * Flow: Welcome carousel → Journey → About you
 */
export function JourneyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const frameWidth = Math.min(width, 430);
  const frameHeight =
    width > 500
      ? Math.min(height, Math.round(frameWidth * (844 / 390)))
      : height;
  const topInset = Math.max(insets.top, 12);
  const bottomInset = Math.max(insets.bottom, 18);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush('/(onboarding)/welcome');
  };

  const handleGetStarted = () => {
    void markIntroCompleted();
    safePush('/(auth)/login');
  };

  return (
    <View
      className="flex-1 items-center justify-center"
      style={{ backgroundColor: colors.black }}
    >
      <StatusBar style="light" />
      <View
        className="overflow-hidden"
        style={{
          width: frameWidth,
          height: frameHeight,
          backgroundColor: colors.black,
          borderRadius: width > 500 ? 28 : 0,
        }}
      >
        {/* Full-bleed hero — no solid black bar at top */}
        <Image
          source={HERO}
          contentFit="cover"
          contentPosition="center"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
          }}
          accessibilityLabel="Athlete running toward camera"
        />

        {/* Soft top fade for title readability (not a black block) */}
        <LinearGradient
          colors={[
            'rgba(0,0,0,0.45)',
            'rgba(0,0,0,0.2)',
            'rgba(0,0,0,0)',
            'rgba(0,0,0,0)',
            'rgba(0,0,0,0.9)',
          ]}
          locations={[0, 0.14, 0.32, 0.58, 1]}
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
          }}
        />

        <View
          className="absolute left-0 right-0 z-20 px-5"
          style={{ top: topInset }}
        >
          <BackButton onPress={handleBack} />
        </View>

        <View
          className="absolute left-0 right-0 z-20 px-8"
          style={{ top: topInset + 40 }}
        >
          <Text className="text-center font-bold text-[28px] leading-[36px]">
            <Text style={{ color: colors.white }}>
              Start your journey{'\n'}with{' '}
            </Text>
            <Text
              style={{
                color: colors.primary,
                fontStyle: 'italic',
                fontFamily: 'Inter_700Bold',
              }}
            >
              {APP_NAME}
            </Text>
          </Text>
        </View>

        {/* Metric callouts over the athlete */}
        <JourneyMetricCallout
          label="Avg. 195 bpm"
          side="left"
          anchorX={52}
          anchorY={36}
          bubbleX={5}
          bubbleY={30}
          containerWidth={frameWidth}
          containerHeight={frameHeight}
        />
        <JourneyMetricCallout
          label="2 hours"
          side="right"
          anchorX={58}
          anchorY={50}
          bubbleX={70}
          bubbleY={46}
          containerWidth={frameWidth}
          containerHeight={frameHeight}
        />
        <JourneyMetricCallout
          label="600 cals burn"
          side="left"
          anchorX={47}
          anchorY={68}
          bubbleX={5}
          bubbleY={62}
          containerWidth={frameWidth}
          containerHeight={frameHeight}
        />

        <View
          className="absolute left-0 right-0 z-30 flex-row items-center justify-between px-6"
          style={{ bottom: bottomInset }}
        >
          <DarkProgressDots total={3} activeIndex={2} />
          <ContinuePillButton
            label="Get Started"
            onPress={handleGetStarted}
            showDivider={false}
          />
        </View>
      </View>
    </View>
  );
}
