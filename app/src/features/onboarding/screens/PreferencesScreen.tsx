import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { FrequencyOptionCard } from '@/src/components/onboarding/FrequencyOptionCard';
import { OnboardingStepLayout } from '@/src/components/onboarding/OnboardingStepLayout';
import { OptionChip } from '@/src/components/onboarding/OptionChip';
import { colors } from '@/src/constants/colors';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import {
  COUNTRY_OPTIONS,
  LANGUAGE_OPTIONS,
  UNIT_SYSTEM_OPTIONS,
} from '@/src/features/onboarding/data/profileOptions';
import { safePush } from '@/src/utils/safeNavigation';
import type { LanguageId } from '@/src/types/onboarding';

function detectDevice() {
  try {
    const { timeZone, locale } = Intl.DateTimeFormat().resolvedOptions();
    const region = locale?.split('-').pop()?.toUpperCase();
    const country = COUNTRY_OPTIONS.some((option) => option.id === region)
      ? (region as string)
      : null;
    const lang = locale?.split('-')[0];
    const language = LANGUAGE_OPTIONS.some((option) => option.id === lang)
      ? (lang as LanguageId)
      : 'en';
    return { timezone: timeZone || 'UTC', country, language };
  } catch {
    return { timezone: 'UTC', country: null, language: 'en' as LanguageId };
  }
}

function SectionTitle({ children }: { children: string }) {
  return (
    <Text
      className="mt-2 font-bold text-[16px]"
      style={{ color: colors.white }}
    >
      {children}
    </Text>
  );
}

/**
 * Name (only if missing), country, language, units; timezone auto-detected.
 */
export function PreferencesScreen() {
  const { answers, setAnswer, setUnitSystem } = useOnboarding();
  const [device] = useState(detectDevice);
  const [askName] = useState(() => !answers.displayName?.trim());

  const country = answers.country ?? device.country;
  const language = answers.language ?? device.language;
  const timezone = answers.timezone ?? device.timezone;
  const name = answers.displayName ?? '';
  const showName = askName || name.trim().length === 0;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush('/(onboarding)/health-conditions');
  };

  const handleNext = () => {
    setAnswer('displayName', name.trim());
    if (country) setAnswer('country', country);
    setAnswer('language', language);
    setAnswer('timezone', timezone);
    safePush('/(onboarding)/all-set');
  };

  return (
    <OnboardingStepLayout
      title="A few preferences 🌍"
      subtitle="Used for meal times, reminders and how numbers are shown."
      onBack={handleBack}
      onNext={handleNext}
      nextDisabled={!country || name.trim().length === 0}
    >
      {showName ? (
        <>
          <SectionTitle>Your name</SectionTitle>
          <TextInput
            value={name}
            onChangeText={(text) => setAnswer('displayName', text.slice(0, 60))}
            placeholder="John Doe"
            placeholderTextColor="rgba(255,255,255,0.35)"
            autoCapitalize="words"
            autoComplete="name"
            maxLength={60}
            accessibilityLabel="Your name"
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
        </>
      ) : null}

      <SectionTitle>Country</SectionTitle>
      <View className="flex-row flex-wrap" style={{ gap: 10 }}>
        {COUNTRY_OPTIONS.map((option) => (
          <OptionChip
            key={option.id}
            role="radio"
            label={option.label}
            selected={country === option.id}
            onPress={() => setAnswer('country', option.id)}
          />
        ))}
      </View>

      <SectionTitle>Language</SectionTitle>
      <View className="flex-row flex-wrap" style={{ gap: 10 }}>
        {LANGUAGE_OPTIONS.map((option) => (
          <OptionChip
            key={option.id}
            role="radio"
            label={option.label}
            selected={language === option.id}
            onPress={() => setAnswer('language', option.id)}
          />
        ))}
      </View>

      <SectionTitle>Units</SectionTitle>
      {UNIT_SYSTEM_OPTIONS.map((option) => (
        <FrequencyOptionCard
          key={option.id}
          title={option.title}
          description={option.description}
          selected={answers.unitSystem === option.id}
          accessibilityLabel={`Select ${option.title} units`}
          onPress={() => setUnitSystem(option.id)}
        />
      ))}

      <Text
        className="mt-1 font-sans text-[13px]"
        style={{ color: 'rgba(255,255,255,0.45)' }}
      >
        Timezone: {timezone} (detected from your device)
      </Text>
    </OnboardingStepLayout>
  );
}
