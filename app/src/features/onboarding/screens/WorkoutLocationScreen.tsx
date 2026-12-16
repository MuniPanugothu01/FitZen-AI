import { SingleChoiceStep } from '@/src/features/onboarding/components/SingleChoiceStep';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import { WORKOUT_LOCATION_OPTIONS } from '@/src/features/onboarding/data/profileOptions';

/**
 * Where the user trains — after experience level.
 */
export function WorkoutLocationScreen() {
  const { answers, setAnswer } = useOnboarding();

  return (
    <SingleChoiceStep
      title="Where will you work out? 🏠"
      subtitle="We'll plan exercises for the equipment you have."
      options={WORKOUT_LOCATION_OPTIONS}
      value={answers.workoutLocation}
      onSelect={(id) => setAnswer('workoutLocation', id)}
      backHref="/(onboarding)/experience-level"
      nextHref="/(onboarding)/workout-frequency"
    />
  );
}
