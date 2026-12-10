import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { BrandLoadingScreen } from '@/src/components/brand/BrandLoadingScreen';

const LAUNCH_MS = 2800;

/**
 * Cold start: branded FitZen AI loading, then continue into the app.
 */
export default function Index() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), LAUNCH_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!ready) {
    return <BrandLoadingScreen />;
  }

  return <Redirect href="/(onboarding)/welcome" />;
}
