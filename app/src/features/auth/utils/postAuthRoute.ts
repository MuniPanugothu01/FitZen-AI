import type { Href } from 'expo-router';
import { profileApi } from '@/src/lib/api/profileApi';
import { ApiError } from '@/src/lib/api/errors';
import { authFlowMemory } from '@/src/features/auth/data/authFlowMemory';
import {
  isOnboardingCompletedLocally,
  markOnboardingCompleted,
} from '@/src/features/onboarding/data/onboardingStatusCache';

export const HOME_ROUTE: Href = '/(tabs)/home';
export const ONBOARDING_START_ROUTE: Href = '/(onboarding)/fitness-goal';
export const SIGN_IN_ROUTE: Href = '/(auth)/sign-in';

/**
 * Where a signed-in user should land: the dashboard once the server confirms
 * a completed profile, otherwise onboarding. Offline falls back to the last
 * server-confirmed state stored on the device.
 */
export async function resolveSignedInRoute(userId: string): Promise<Href> {
  // Set when a signed-out user reached All Set and was sent to sign in.
  const resume = authFlowMemory.takeReturnAfterAuth();
  try {
    const status = await profileApi.onboardingStatus();
    if (status.completed) {
      await markOnboardingCompleted(userId);
      return HOME_ROUTE;
    }
    return resume ?? ONBOARDING_START_ROUTE;
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unauthenticated') return SIGN_IN_ROUTE;
    if (await isOnboardingCompletedLocally(userId)) return HOME_ROUTE;
    return resume ?? ONBOARDING_START_ROUTE;
  }
}
