import { SingleChoiceStep } from '@/src/features/onboarding/components/SingleChoiceStep';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import { SESSION_DURATION_OPTIONS } from '@/src/features/onboarding/data/profileOptions';

/**
 * Preferred session length — after workout frequency.
 */
export function SessionDurationScreen() {
  const { answers, setAnswer } = useOnboarding();

  return (
    <SingleChoiceStep
      title="How long should each workout be? ⏱️"
      subtitle="Select one option."
      options={SESSION_DURATION_OPTIONS}
      value={answers.sessionDurationMin}
      onSelect={(id) => setAnswer('sessionDurationMin', id)}
      backHref="/(onboarding)/workout-frequency"
      nextHref="/(onboarding)/activities"
    />
  );
}
