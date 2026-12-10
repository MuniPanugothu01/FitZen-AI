import { Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { OnboardingStepLayout } from '@/src/components/onboarding/OnboardingStepLayout';
import { OptionChip } from '@/src/components/onboarding/OptionChip';
import { colors } from '@/src/constants/colors';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import { ALLERGY_OPTIONS } from '@/src/features/onboarding/data/profileOptions';
import { safePush } from '@/src/utils/safeNavigation';

/**
 * Food allergies — after diet. "No allergies" excludes the other chips.
 */
export function AllergiesScreen() {
  const { answers, setAnswer, toggleExclusiveItem } = useOnboarding();
  const selected = new Set(answers.allergies);
  const hasNone = selected.has('none');

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush('/(onboarding)/diet');
  };

  return (
    <OnboardingStepLayout
      title="Any food allergies? 🥜"
      subtitle="Meal suggestions will never include these. Select all that apply."
      onBack={handleBack}
      onNext={() => safePush('/(onboarding)/health-conditions')}
      nextDisabled={answers.allergies.length === 0}
    >
      <View className="flex-row flex-wrap" style={{ gap: 10 }}>
        {ALLERGY_OPTIONS.map((option) => (
          <OptionChip
            key={option.id}
            label={option.label}
            selected={selected.has(option.id)}
            onPress={() => toggleExclusiveItem('allergies', option.id)}
          />
        ))}
      </View>

      {!hasNone ? (
        <View className="mt-2">
          <Text
            className="mb-2 font-semibold text-[14px]"
            style={{ color: colors.white }}
          >
            Anything else?
          </Text>
          <TextInput
            value={answers.allergiesOther}
            onChangeText={(text) =>
              setAnswer('allergiesOther', text.slice(0, 100))
            }
            placeholder="e.g. kiwi, mustard"
            placeholderTextColor="rgba(255,255,255,0.35)"
            maxLength={100}
            accessibilityLabel="Other allergies"
            className="font-sans text-[15px]"
            style={{
              color: colors.white,
              backgroundColor: '#121212',
              borderWidth: 1.5,
              borderColor: 'rgba(255,255,255,0.16)',
              borderRadius: 14,
              paddingHorizontal: 16,
              paddingVertical: 14,
            }}
          />
        </View>
      ) : null}
    </OnboardingStepLayout>
  );
}
