import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { OnboardingStepLayout } from '@/src/components/onboarding/OnboardingStepLayout';
import { OptionChip } from '@/src/components/onboarding/OptionChip';
import { colors } from '@/src/constants/colors';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import {
  HEALTH_CONDITION_OPTIONS,
  INJURY_OPTIONS,
} from '@/src/features/onboarding/data/profileOptions';
import { safePush } from '@/src/utils/safeNavigation';

/**
 * Health conditions + injuries with explicit health-data consent.
 */
export function HealthConditionsScreen() {
  const { answers, setAnswer, toggleExclusiveItem } = useOnboarding();
  const conditions = new Set(answers.healthConditions);
  const injuries = new Set(answers.injuries);

  const sharesHealthData =
    answers.healthConditions.some((id) => id !== 'none') ||
    answers.injuries.some((id) => id !== 'none');
  const missingSelection =
    answers.healthConditions.length === 0 || answers.injuries.length === 0;
  const needsConsent = sharesHealthData && !answers.healthDataConsent;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush('/(onboarding)/allergies');
  };

  return (
    <OnboardingStepLayout
      title="Anything we should know? 🩺"
      subtitle="This keeps your plan safe. Choose None if nothing applies."
      onBack={handleBack}
      onNext={() => safePush('/(onboarding)/preferences')}
      nextDisabled={missingSelection || needsConsent}
      footerNote={
        needsConsent
          ? 'Please allow FitZen to use your health information.'
          : null
      }
    >
      <Text className="font-bold text-[16px]" style={{ color: colors.white }}>
        Health conditions
      </Text>
      <View className="flex-row flex-wrap" style={{ gap: 10 }}>
        {HEALTH_CONDITION_OPTIONS.map((option) => (
          <OptionChip
            key={option.id}
            label={option.label}
            selected={conditions.has(option.id)}
            onPress={() => toggleExclusiveItem('healthConditions', option.id)}
          />
        ))}
      </View>

      <Text
        className="mt-3 font-bold text-[16px]"
        style={{ color: colors.white }}
      >
        Injuries or pain
      </Text>
      <View className="flex-row flex-wrap" style={{ gap: 10 }}>
        {INJURY_OPTIONS.map((option) => (
          <OptionChip
            key={option.id}
            label={option.label}
            selected={injuries.has(option.id)}
            onPress={() => toggleExclusiveItem('injuries', option.id)}
          />
        ))}
      </View>

      {sharesHealthData ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: answers.healthDataConsent }}
          accessibilityLabel="Allow FitZen to use my health information"
          onPress={() =>
            setAnswer('healthDataConsent', !answers.healthDataConsent)
          }
          className="mt-3 flex-row items-start rounded-[16px] px-4 py-3.5 active:opacity-95"
          style={{
            backgroundColor: '#121212',
            borderWidth: 1.5,
            borderColor: answers.healthDataConsent
              ? colors.primary
              : 'rgba(255,255,255,0.16)',
          }}
        >
          <View
            className="mr-3 mt-0.5 h-6 w-6 items-center justify-center rounded-md"
            style={{
              borderWidth: 2,
              borderColor: answers.healthDataConsent
                ? colors.primary
                : 'rgba(255,255,255,0.28)',
              backgroundColor: answers.healthDataConsent
                ? colors.primary
                : 'transparent',
            }}
          >
            {answers.healthDataConsent ? (
              <Check size={14} color="#000000" strokeWidth={3} />
            ) : null}
          </View>
          <Text
            className="flex-1 font-sans text-[13px] leading-[19px]"
            style={{ color: 'rgba(255,255,255,0.8)' }}
          >
            I allow FitZen to store and use this health information to
            personalise my plan. I can withdraw this at any time in Settings.
          </Text>
        </Pressable>
      ) : null}

      <Text
        className="mt-2 font-sans text-[12px] leading-[18px]"
        style={{ color: 'rgba(255,255,255,0.45)' }}
      >
        FitZen AI is not a medical service and does not give medical advice. If
        you have a medical condition, are pregnant or have a history of eating
        disorders, please talk to a doctor before changing your diet or
        training.
      </Text>
    </OnboardingStepLayout>
  );
}
