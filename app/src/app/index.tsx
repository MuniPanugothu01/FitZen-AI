import { useEffect, useState } from 'react';
import { Redirect, type Href } from 'expo-router';
import { BrandLoadingScreen } from '@/src/components/brand/BrandLoadingScreen';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { resolveSignedOutRoute } from '@/src/features/auth/utils/launchRoute';
import { resolveSignedInRoute } from '@/src/features/auth/utils/postAuthRoute';

const LAUNCH_MS = 2800;

/**
 * Cold start: branded loading while the stored session is restored, then
 * route by auth state and server-confirmed onboarding status.
 */
export default function Index() {
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? (user?.id ?? null) : null;
  const [launchDone, setLaunchDone] = useState(false);
  const [signedInTarget, setSignedInTarget] = useState<{ userId: string; href: Href } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setLaunchDone(true), LAUNCH_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    resolveSignedInRoute(userId).then((href) => {
      if (!cancelled) setSignedInTarget({ userId, href });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const target: Href | null =
    status === 'signedOut'
      ? resolveSignedOutRoute()
      : userId && signedInTarget?.userId === userId
        ? signedInTarget.href
        : null;

  if (status === 'restoring' || !launchDone || !target) {
    return <BrandLoadingScreen />;
  }

  return <Redirect href={target} />;
}
