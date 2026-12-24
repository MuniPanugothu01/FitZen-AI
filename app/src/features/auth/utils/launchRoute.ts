import type { Href } from 'expo-router';

export const INTRO_ROUTE: Href = '/(onboarding)/welcome';
export const LOGIN_ROUTE: Href = '/(auth)/login';

/** Signed-out cold start always opens the three demo screens. */
export function resolveSignedOutRoute(): Href {
  return INTRO_ROUTE;
}
