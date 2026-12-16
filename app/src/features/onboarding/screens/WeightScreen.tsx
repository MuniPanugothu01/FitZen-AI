import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { safePush } from '@/src/utils/safeNavigation';
import { MeasurementScreenLayout } from '@/src/components/onboarding/MeasurementScreenLayout';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';

const LBS_PER_KG = 2.20462;

export function WeightScreen() {
  const router = useRouter();
  const { answers, setWeightKg, setWeightUnit } = useOnboarding();

  const unit = answers.weightUnit ?? 'KG';
  const weightKg = answers.weightKg ?? 60;

  const { min, max, step, majorEvery, displayValue, unitLabel } =
    useMemo(() => {
      if (unit === 'LBS') {
        return {
          min: 66,
          max: 330,
          step: 0.5,
          majorEvery: 5,
          displayValue: weightKg * LBS_PER_KG,
          unitLabel: 'lbs',
        };
      }
      return {
        min: 30,
        max: 150,
        step: 0.5,
        majorEvery: 5,
        displayValue: weightKg,
        unitLabel: 'kg',
      };
    }, [unit, weightKg]);

  return (
    <MeasurementScreenLayout
      step={6}
      titleLead="What's Your"
      titleAccent="Weight?"
      unitOptions={['LBS', 'KG']}
      unit={unit}
      onUnitChange={(next) => setWeightUnit(next === 'LBS' ? 'LBS' : 'KG')}
      value={Number(displayValue.toFixed(1))}
      onValueChange={(value) => {
        if (unit === 'LBS') {
          setWeightKg(Number((value / LBS_PER_KG).toFixed(1)));
          return;
        }
        setWeightKg(value);
      }}
      min={min}
      max={max}
      stepSize={step}
      majorEvery={majorEvery}
      unitLabel={unitLabel}
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
          return;
        }
        safePush('/(onboarding)/height');
      }}
      onContinue={() => {
        if (answers.weightKg == null) setWeightKg(weightKg);
        safePush('/(onboarding)/target-weight');
      }}
    />
  );
}
