import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { safePush } from '@/src/utils/safeNavigation';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '@/src/components/onboarding/BackButton';
import { ContinuePillButton } from '@/src/components/onboarding/ContinuePillButton';
import { DarkProgressDots } from '@/src/components/onboarding/DarkProgressDots';
import { GoalOptionCard } from '@/src/components/onboarding/GoalOptionCard';
import { StepProgress } from '@/src/components/onboarding/StepProgress';
import { colors } from '@/src/constants/colors';
import { FITNESS_GOALS } from '@/src/features/onboarding/data/goals';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import type { FitnessGoalId } from '@/src/types/onboarding';

/**
 * About you / fitness goal — dark premium theme.
 */
export function FitnessGoalScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { answers, setFitnessGoal } = useOnboarding();

  const contentMaxWidth = width >= 900 ? 430 : width >= 768 ? 520 : undefined;
  const selectedGoal = answers.fitnessGoal ?? 'lose_weight';

  const handleSelect = (goalId: FitnessGoalId) => {
    setFitnessGoal(goalId);
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush('/(onboarding)/welcome');
  };

  const handleNext = () => {
    if (!answers.fitnessGoal) {
      setFitnessGoal('lose_weight');
    }
    safePush('/(onboarding)/gender');
  };

  return (
    <View
      className="flex-1"
      style={{
        backgroundColor: colors.black,
        paddingTop: Math.max(insets.top, 12),
      }}
    >
      <StatusBar style="light" />
      <View
        className="flex-1 self-center w-full"
        style={{ maxWidth: contentMaxWidth }}
      >
        <View className="px-6 pt-2">
          <View className="relative z-10 flex-row items-center justify-between">
            <BackButton onPress={handleBack} />
            <Text
              className="font-medium text-[13px] leading-4"
              style={{ color: 'rgba(255,255,255,0.55)' }}
            >
              About you
            </Text>
            <View className="h-9 w-9" />
          </View>

          <View className="mt-4">
            <StepProgress total={5} currentStep={1} />
          </View>
          <Text
            className="mt-7 text-center font-semibold text-[22px] leading-7"
            style={{ color: colors.white }}
          >
            What&apos;s your main goal?
          </Text>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 28,
            paddingBottom: 16,
            gap: 14,
          }}
          showsVerticalScrollIndicator={false}
        >
          {FITNESS_GOALS.map((goal) => (
            <GoalOptionCard
              key={goal.id}
              title={goal.title}
              description={goal.description}
              image={goal.image}
              selected={selectedGoal === goal.id}
              accessibilityLabel={goal.accessibilityLabel}
              onPress={() => handleSelect(goal.id)}
            />
          ))}
        </ScrollView>

        <View
          className="flex-row items-center justify-between px-6"
          style={{ paddingBottom: Math.max(insets.bottom, 16), paddingTop: 8 }}
        >
          <DarkProgressDots total={4} activeIndex={0} />
          <ContinuePillButton label="Next" onPress={handleNext} />
        </View>
      </View>
    </View>
  );
}
