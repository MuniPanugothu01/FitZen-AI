import { Text, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { safePush } from '@/src/utils/safeNavigation';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '@/src/components/onboarding/BackButton';
import { ContinuePillButton } from '@/src/components/onboarding/ContinuePillButton';
import { DarkProgressDots } from '@/src/components/onboarding/DarkProgressDots';
import { GenderHeroCarousel } from '@/src/components/onboarding/GenderHeroCarousel';
import { GenderOptionButton } from '@/src/components/onboarding/GenderOptionButton';
import { colors } from '@/src/constants/colors';
import { GENDER_OPTIONS } from '@/src/features/onboarding/data/gender';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import type { GenderId } from '@/src/types/onboarding';

/**
 * Gender selection — shown right after About you (fitness goal).
 */
export function GenderScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { answers, setGender } = useOnboarding();

  const frameWidth = Math.min(width, 430);
  const selectedGender = answers.gender ?? 'female';
  const carouselHeight = Math.min(Math.round(height * 0.4), 340);

  const handleSelect = (gender: GenderId) => {
    setGender(gender);
  };

  const handleBack = () => {
    // One step only — back to About you
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush('/(onboarding)/fitness-goal');
  };

  const handleContinue = () => {
    if (!answers.gender) {
      setGender('female');
    }
    safePush('/(onboarding)/birthday');
  };

  return (
    <View
      className="flex-1 items-center justify-center"
      style={{ backgroundColor: colors.black }}
    >
      <StatusBar style="light" />
      <View
        className="flex-1 overflow-hidden"
        style={{
          width: frameWidth,
          backgroundColor: colors.black,
          borderRadius: width > 500 ? 28 : 0,
          paddingTop: Math.max(insets.top, 10),
          paddingBottom: Math.max(insets.bottom, 16),
        }}
      >
        <View className="z-10 px-5 pb-1">
          <BackButton onPress={handleBack} />
        </View>

        <GenderHeroCarousel width={frameWidth} height={carouselHeight} />

        <View className="mt-6 px-6">
          <Text className="text-center font-bold text-[28px] leading-9">
            <Text style={{ color: colors.white }}>Choose your </Text>
            <Text
              style={{
                color: colors.primary,
                fontStyle: 'italic',
                fontFamily: 'Inter_700Bold',
              }}
            >
              gender
            </Text>
          </Text>
        </View>

        <View className="mt-6 gap-3.5 px-6">
          {GENDER_OPTIONS.map((option) => (
            <GenderOptionButton
              key={option.id}
              id={option.id}
              label={option.label}
              selected={selectedGender === option.id}
              accessibilityLabel={option.accessibilityLabel}
              onPress={() => handleSelect(option.id)}
            />
          ))}
        </View>

        <View className="flex-1" />

        <View className="flex-row items-center justify-between px-6">
          <DarkProgressDots total={4} activeIndex={0} />
          <ContinuePillButton onPress={handleContinue} />
        </View>
      </View>
    </View>
  );
}
