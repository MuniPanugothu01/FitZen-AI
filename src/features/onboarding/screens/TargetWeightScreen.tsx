import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { safePush } from '@/src/utils/safeNavigation';
import { MeasurementScreenLayout } from '@/src/components/onboarding/MeasurementScreenLayout';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';
import { checkGoalTarget } from '@/src/features/onboarding/utils/onboardingValidation';
import type { FitnessGoalId } from '@/src/types/onboarding';

const LBS_PER_KG = 2.20462;

function suggestedTarget(goal: FitnessGoalId | null, weightKg: number) {
  if (goal === 'lose_weight') return Math.max(30, weightKg - 5);
  if (goal === 'gain_weight') return weightKg + 5;
  return weightKg;
}

export function TargetWeightScreen() {
  const router = useRouter();
  const { answers, setTargetWeightKg, setWeightUnit } = useOnboarding();
  const [attempted, setAttempted] = useState(false);

  const unit = answers.weightUnit ?? 'KG';
  const weightKg = answers.weightKg ?? 60;
  const targetKg =
    answers.targetWeightKg ?? suggestedTarget(answers.fitnessGoal, weightKg);
  const goalError = checkGoalTarget(answers.fitnessGoal, weightKg, targetKg);

  const { min, max, step, majorEvery, displayValue, unitLabel } =
    useMemo(() => {
      if (unit === 'LBS') {
        return {
          min: 66,
          max: 330,
          step: 0.5,
          majorEvery: 5,
          displayValue: targetKg * LBS_PER_KG,
          unitLabel: 'lbs',
        };
      }
      return {
        min: 30,
        max: 150,
        step: 0.5,
        majorEvery: 5,
        displayValue: targetKg,
        unitLabel: 'kg',
      };
    }, [unit, targetKg]);

  const handleContinue = () => {
    if (goalError) {
      setAttempted(true);
      return;
    }
    if (answers.targetWeightKg == null) setTargetWeightKg(targetKg);
    safePush('/(onboarding)/activity-level');
  };

  return (
    <MeasurementScreenLayout
      step={7}
      titleLead="What's Your Target"
      titleAccent="Weight?"
      unitOptions={['LBS', 'KG']}
      unit={unit}
      onUnitChange={(next) => setWeightUnit(next === 'LBS' ? 'LBS' : 'KG')}
      value={Number(displayValue.toFixed(1))}
      onValueChange={(value) => {
        if (unit === 'LBS') {
          setTargetWeightKg(Number((value / LBS_PER_KG).toFixed(1)));
          return;
        }
        setTargetWeightKg(value);
      }}
      min={min}
      max={max}
      stepSize={step}
      majorEvery={majorEvery}
      unitLabel={unitLabel}
      errorText={attempted ? goalError : null}
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
          return;
        }
        safePush('/(onboarding)/weight');
      }}
      onContinue={handleContinue}
    />
  );
}
