import { Stack } from 'expo-router';
import { OnboardingProvider } from '@/src/features/onboarding/context/OnboardingContext';
import { colors } from '@/src/constants/colors';

export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.black },
          animation: 'slide_from_right',
        }}
      />
    </OnboardingProvider>
  );
}
