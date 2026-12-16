import { Text, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { safePush } from '@/src/utils/safeNavigation';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '@/src/components/onboarding/BackButton';
import { BirthdayWheelPicker } from '@/src/components/onboarding/BirthdayWheelPicker';
import { CardioActivityCard } from '@/src/components/onboarding/CardioActivityCard';
import { ContinuePillButton } from '@/src/components/onboarding/ContinuePillButton';
import { DarkProgressDots } from '@/src/components/onboarding/DarkProgressDots';
import { colors } from '@/src/constants/colors';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import { checkAge } from '@/src/features/onboarding/utils/onboardingValidation';
import type { BirthdayValue } from '@/src/types/onboarding';

/**
 * Birthday selection — shown after gender.
 */
export function BirthdayScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { answers, setBirthday } = useOnboarding();

  const frameWidth = Math.min(width, 430);
  const birthday: BirthdayValue = answers.birthday ?? {
    month: 2,
    day: 16,
    year: 2004,
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush('/(onboarding)/gender');
  };

  const ageCheck = checkAge(birthday);

  const handleContinue = () => {
    if (ageCheck.status === 'blocked') return;
    if (!answers.birthday) {
      setBirthday(birthday);
    }
    safePush('/(onboarding)/height');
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
        <View className="z-10 px-5 pb-2">
          <BackButton onPress={handleBack} />
        </View>

        <View className="mt-1 px-1">
          <CardioActivityCard width={frameWidth} />
        </View>

        <View className="mt-14 px-6">
          <Text className="text-center font-bold text-[28px] leading-9">
            <Text style={{ color: colors.white }}>Choose your </Text>
            <Text
              style={{
                color: colors.primary,
                fontStyle: 'italic',
                fontFamily: 'Inter_700Bold',
              }}
            >
              birthday
            </Text>
          </Text>
        </View>

        <View className="mt-6">
          <BirthdayWheelPicker value={birthday} onChange={setBirthday} />
        </View>

        {ageCheck.status !== 'ok' ? (
          <Text
            className="mt-4 px-8 text-center font-sans text-[13px] leading-[18px]"
            style={{
              color:
                ageCheck.status === 'blocked'
                  ? '#FF8A80'
                  : 'rgba(255,255,255,0.6)',
            }}
          >
            {ageCheck.message}
          </Text>
        ) : null}

        <View className="flex-1" />

        <View className="flex-row items-center justify-between px-6">
          <DarkProgressDots total={4} activeIndex={1} />
          <ContinuePillButton onPress={handleContinue} />
        </View>
      </View>
    </View>
  );
}
