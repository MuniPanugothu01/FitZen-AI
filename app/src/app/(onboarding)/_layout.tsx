import { useEffect, useState } from 'react';
import { Redirect, Stack, useSegments, type Href } from 'expo-router';
import { BrandLoadingScreen } from '@/src/components/brand/BrandLoadingScreen';
import { OnboardingProvider } from '@/src/features/onboarding/context/OnboardingContext';
import { colors } from '@/src/constants/colors';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { LOGIN_ROUTE } from '@/src/features/auth/utils/launchRoute';
import { HOME_ROUTE, SIGN_IN_ROUTE, resolveSignedInRoute } from '@/src/features/auth/utils/postAuthRoute';
import { isOnboardingCompletedLocally } from '@/src/features/onboarding/data/onboardingStatusCache';
import { isIntroScreen } from '@/src/features/onboarding/utils/resumeOnboarding';

export default function OnboardingLayout() {
  const { status, user } = useAuth();
  const segments = useSegments();
  const intro = isIntroScreen(segments[segments.length - 1]);
  const [gate, setGate] = useState<{ userId: string; href: Href } | null>(null);
  const signedInHref = status === 'signedIn' && user && gate?.userId === user.id ? gate.href : null;

  useEffect(() => {
    if (status !== 'signedIn' || !user) return;
    let cancelled = false;
    (async () => {
      if (await isOnboardingCompletedLocally(user.id)) {
        if (!cancelled) setGate({ userId: user.id, href: HOME_ROUTE });
        return;
      }
      const href = await resolveSignedInRoute(user.id, false);
      if (!cancelled) setGate({ userId: user.id, href });
    })();
    return () => {
      cancelled = true;
    };
  }, [status, user]);

  if (status === 'restoring') return <BrandLoadingScreen />;
  if (!intro && status === 'signedOut') return <Redirect href={LOGIN_ROUTE} />;
  if (status === 'signedIn' && !signedInHref) return <BrandLoadingScreen />;
  if (status === 'signedIn' && signedInHref === HOME_ROUTE) return <Redirect href={HOME_ROUTE} />;
  if (status === 'signedIn' && signedInHref === SIGN_IN_ROUTE) return <Redirect href={LOGIN_ROUTE} />;
  if (status === 'signedIn' && intro && signedInHref) return <Redirect href={signedInHref} />;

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
