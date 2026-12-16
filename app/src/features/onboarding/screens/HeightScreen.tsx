import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import { safePush } from '@/src/utils/safeNavigation';
import { MeasurementScreenLayout } from '@/src/components/onboarding/MeasurementScreenLayout';
import { useOnboarding } from '@/src/features/onboarding/context/OnboardingContext';

const CM_PER_INCH = 2.54;

export function HeightScreen() {
  const router = useRouter();
  const { answers, setHeightCm, setHeightUnit } = useOnboarding();

  const unit = answers.heightUnit ?? 'CM';
  const heightCm = answers.heightCm ?? 165;

  const config = useMemo(() => {
    if (unit === 'FT') {
      // Store/display as total inches for a stable ruler (avoids float crash)
      return {
        min: 48,
        max: 84,
        step: 0.5,
        majorEvery: 6,
        displayValue: Number((heightCm / CM_PER_INCH).toFixed(1)),
        unitLabel: 'in',
      };
    }
    return {
      min: 120,
      max: 220,
      step: 0.5,
      majorEvery: 10,
      displayValue: Number(heightCm.toFixed(1)),
      unitLabel: 'cm',
    };
  }, [unit, heightCm]);

  return (
    <MeasurementScreenLayout
      step={5}
      titleLead="What's Your"
      titleAccent="Height?"
      unitOptions={['FT', 'CM']}
      unit={unit}
      onUnitChange={(next) => setHeightUnit(next === 'FT' ? 'FT' : 'CM')}
      value={config.displayValue}
      onValueChange={(value) => {
        if (unit === 'FT') {
          setHeightCm(Number((value * CM_PER_INCH).toFixed(1)));
          return;
        }
        setHeightCm(value);
      }}
      min={config.min}
      max={config.max}
      stepSize={config.step}
      majorEvery={config.majorEvery}
      unitLabel={config.unitLabel}
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
          return;
        }
        safePush('/(onboarding)/birthday');
      }}
      onContinue={() => {
        if (answers.heightCm == null) setHeightCm(heightCm);
        safePush('/(onboarding)/weight');
      }}
    />
  );
}
