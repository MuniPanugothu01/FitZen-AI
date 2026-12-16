import { SingleChoiceStep } from '@/src/features/onboarding/components/SingleChoiceStep';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import { ACTIVITY_LEVEL_OPTIONS } from '@/src/features/onboarding/data/profileOptions';

/**
 * Daily activity level — used for the calorie multiplier. After target weight.
 */
export function ActivityLevelScreen() {
  const { answers, setAnswer } = useOnboarding();

  return (
    <SingleChoiceStep
      title="How active are you day to day? 🚶"
      subtitle="Outside of planned workouts. Select one option."
      options={ACTIVITY_LEVEL_OPTIONS}
      value={answers.activityLevel}
      onSelect={(id) => setAnswer('activityLevel', id)}
      backHref="/(onboarding)/target-weight"
      nextHref="/(onboarding)/experience-level"
    />
  );
}
