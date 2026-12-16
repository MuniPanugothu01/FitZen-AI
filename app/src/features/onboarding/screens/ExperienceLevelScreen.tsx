import { SingleChoiceStep } from '@/src/features/onboarding/components/SingleChoiceStep';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import { EXPERIENCE_LEVEL_OPTIONS } from '@/src/features/onboarding/data/profileOptions';

/**
 * Training experience — after activity level.
 */
export function ExperienceLevelScreen() {
  const { answers, setAnswer } = useOnboarding();

  return (
    <SingleChoiceStep
      title="What's your training experience? 💪"
      subtitle="We'll match exercise difficulty to your level."
      options={EXPERIENCE_LEVEL_OPTIONS}
      value={answers.experienceLevel}
      onSelect={(id) => setAnswer('experienceLevel', id)}
      backHref="/(onboarding)/activity-level"
      nextHref="/(onboarding)/workout-location"
    />
  );
}
