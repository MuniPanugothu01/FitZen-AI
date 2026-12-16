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
import { DietOptionCard } from '@/src/components/onboarding/DietOptionCard';
import { colors } from '@/src/constants/colors';
import { DIET_OPTIONS } from '@/src/features/onboarding/data/diets';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import type { DietId } from '@/src/types/onboarding';

/**
 * Diet preference — shown after target weight (no top progress bar).
 */
export function DietScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { answers, setDiet } = useOnboarding();

  const frameWidth = Math.min(width, 430);
  const selectedDiet: DietId = answers.diet ?? 'non_vegetarian';

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush('/(onboarding)/activities');
  };

  const handleContinue = () => {
    if (!answers.diet) {
      setDiet(selectedDiet);
    }
    safePush('/(onboarding)/allergies');
  };

  return (
    <View
      className="flex-1 items-center"
      style={{ backgroundColor: colors.black }}
    >
      <StatusBar style="light" />
      <View
        className="flex-1 w-full overflow-hidden"
        style={{
          maxWidth: frameWidth,
          backgroundColor: colors.black,
          paddingTop: Math.max(insets.top, 10),
        }}
      >
        <View className="px-5 pb-2">
          <BackButton onPress={handleBack} />
        </View>

        <View className="px-6 pt-4">
          <Text
            className="font-bold text-[28px] leading-9"
            style={{ color: colors.white }}
          >
            What is your diet?
          </Text>
          <Text
            className="mt-2.5 font-sans text-[14px] leading-5"
            style={{ color: 'rgba(255,255,255,0.48)' }}
          >
            Choose one of the first three types of diet in the free version.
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
          {DIET_OPTIONS.map((option) => (
            <DietOptionCard
              key={option.id}
              title={option.title}
              description={option.description}
              image={option.image}
              includedInFree={option.includedInFree}
              selected={selectedDiet === option.id}
              accessibilityLabel={option.accessibilityLabel}
              onPress={() => setDiet(option.id)}
            />
          ))}
        </ScrollView>

        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: 'rgba(255,255,255,0.08)',
            paddingHorizontal: 24,
            paddingTop: 16,
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue"
            onPress={handleContinue}
            className="min-h-[54px] items-center justify-center rounded-[14px] active:opacity-90"
            style={{ backgroundColor: colors.primary }}
          >
            <Text
              className="font-bold text-[15px] tracking-[1.2px]"
              style={{ color: colors.primaryForeground }}
            >
              CONTINUE
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
