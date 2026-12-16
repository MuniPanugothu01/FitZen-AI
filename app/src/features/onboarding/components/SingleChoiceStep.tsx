import { router, type Href } from 'expo-router';
import { FrequencyOptionCard } from '@/src/components/onboarding/FrequencyOptionCard';
import { OnboardingStepLayout } from '@/src/components/onboarding/OnboardingStepLayout';
import type { CardOption } from '@/src/features/onboarding/data/profileOptions';
import { safePush } from '@/src/utils/safeNavigation';

type SingleChoiceStepProps<T extends string | number> = {
  title: string;
  subtitle: string;
  options: CardOption<T>[];
  value: T | null;
  onSelect: (value: T) => void;
  backHref: Href;
  nextHref: Href;
};

/** Required single-select step built from radio cards. */
export function SingleChoiceStep<T extends string | number>({
  title,
  subtitle,
  options,
  value,
  onSelect,
  backHref,
  nextHref,
}: SingleChoiceStepProps<T>) {
  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    safePush(backHref);
  };

  return (
    <OnboardingStepLayout
      title={title}
      subtitle={subtitle}
      onBack={handleBack}
      onNext={() => safePush(nextHref)}
      nextDisabled={value == null}
    >
      {options.map((option) => (
        <FrequencyOptionCard
          key={String(option.id)}
          title={option.title}
          description={option.description}
          selected={value === option.id}
          accessibilityLabel={`Select ${option.title}`}
          onPress={() => onSelect(option.id)}
        />
      ))}
    </OnboardingStepLayout>
  );
}
