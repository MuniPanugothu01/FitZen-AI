import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { safePush } from '@/src/utils/safeNavigation';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '@/src/components/onboarding/BackButton';
import { FrequencyOptionCard } from '@/src/components/onboarding/FrequencyOptionCard';
import { colors } from '@/src/constants/colors';
import { WORKOUT_FREQUENCY_OPTIONS } from '@/src/features/onboarding/data/workoutFrequency';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import type { WorkoutFrequencyId } from '@/src/types/onboarding';

/**
 * Workout frequency — after activities, single-select radio cards.
 */
export function WorkoutFrequencyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { answers, setWorkoutFrequency } = useOnboarding();

  const frameWidth = Math.min(width, 430);
  const selected: WorkoutFrequencyId = answers.workoutFrequency ?? '3_4_days';

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush('/(onboarding)/workout-location');
  };

  const goNext = () => {
    if (!answers.workoutFrequency) {
      setWorkoutFrequency(selected);
    }
    safePush('/(onboarding)/session-duration');
  };

  return (
    <View
      className="flex-1 items-center"
      style={{ backgroundColor: colors.black }}
    >
      <StatusBar style="light" />
      <View
        className="flex-1 w-full"
        style={{
          maxWidth: frameWidth,
          backgroundColor: colors.black,
          paddingTop: Math.max(insets.top, 12),
        }}
      >
        <View className="px-5 pt-2 pb-1">
          <BackButton onPress={handleBack} />
        </View>

        <View className="px-6 pt-6">
          <Text
            className="font-bold text-[28px] leading-9"
            style={{ color: colors.white }}
          >
            How often do you want to workout? 🏃‍♀️
          </Text>
          <Text
            className="mt-3 font-sans text-[15px] leading-5"
            style={{ color: 'rgba(255,255,255,0.45)' }}
          >
            Select one option.
          </Text>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 28,
            paddingBottom: 20,
            gap: 14,
          }}
          showsVerticalScrollIndicator={false}
        >
          {WORKOUT_FREQUENCY_OPTIONS.map((option) => (
            <FrequencyOptionCard
              key={option.id}
              title={option.title}
              description={option.description}
              selected={selected === option.id}
              accessibilityLabel={option.accessibilityLabel}
              onPress={() => setWorkoutFrequency(option.id)}
            />
          ))}
        </ScrollView>

        <View
          className="px-6 pt-2"
          style={{ paddingBottom: Math.max(insets.bottom, 22) }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next"
            onPress={goNext}
            className="h-[56px] items-center justify-center rounded-2xl active:opacity-90"
            style={{ backgroundColor: colors.primary }}
          >
            <Text
              className="font-bold text-[17px]"
              style={{ color: colors.primaryForeground }}
            >
              Next
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip"
            onPress={goNext}
            hitSlop={12}
            className="mt-5 items-center py-1 active:opacity-70"
          >
            <Text
              className="font-semibold text-[16px]"
              style={{ color: colors.primary }}
            >
              Skip
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
