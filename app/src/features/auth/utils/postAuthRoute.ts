import type { Href } from 'expo-router';
import { profileApi } from '@/src/lib/api/profileApi';
import { ApiError } from '@/src/lib/api/errors';
import { authFlowMemory } from '@/src/features/auth/data/authFlowMemory';
import {
  isOnboardingCompletedLocally,
  markOnboardingCompleted,
} from '@/src/features/onboarding/data/onboardingStatusCache';
import { INITIAL_ANSWERS, loadOnboardingDraft } from '@/src/features/onboarding/data/onboardingStorage';
import { fromOnboardingDraft } from '@/src/features/onboarding/utils/onboardingDraft';
import { resumeOnboardingHref } from '@/src/features/onboarding/utils/resumeOnboarding';

export const HOME_ROUTE: Href = '/(tabs)/home';
export const ONBOARDING_START_ROUTE: Href = '/(onboarding)/fitness-goal';
export const ROLE_SELECTION_ROUTE: Href = '/role-selection';
export const SIGN_IN_ROUTE: Href = '/(auth)/login';

async function onboardingProgressRouteFor(userId: string): Promise<Href> {
  const local = await loadOnboardingDraft();
  let answers =
    local.ownerUserId == null || local.ownerUserId === userId ? local.answers : INITIAL_ANSWERS;
  try {
    const { draft } = await profileApi.getDraft();
    if (draft) answers = { ...answers, ...fromOnboardingDraft(draft) };
  } catch {
    // Offline resume uses the on-device draft.
  }
  return resumeOnboardingHref(answers);
}

async function resumeRouteFor(userId: string): Promise<Href> {
  const resumeRoute = await onboardingProgressRouteFor(userId);
  // New accounts choose whether they are here to train or to find a coach.
  // People with an in-progress profile continue from their last unanswered step.
  return resumeRoute === ONBOARDING_START_ROUTE ? ROLE_SELECTION_ROUTE : resumeRoute;
}

/** Called after the user picks the fitness user card. */
export async function resolveUserStartRoute(userId: string): Promise<Href> {
  try {
    const status = await profileApi.onboardingStatus();
    if (status.completed) {
      await markOnboardingCompleted(userId);
      return HOME_ROUTE;
    }
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unauthenticated') return SIGN_IN_ROUTE;
    if (await isOnboardingCompletedLocally(userId)) return HOME_ROUTE;
  }
  return onboardingProgressRouteFor(userId);
}

/** Successful sign-in always lands on the role chooser before the app area. */
export async function resolvePostLoginRoute(userId: string): Promise<Href> {
  const resolved = await resolveSignedInRoute(userId);
  return resolved === SIGN_IN_ROUTE ? SIGN_IN_ROUTE : ROLE_SELECTION_ROUTE;
}

/**
 * Where a signed-in user should land: the dashboard once the server confirms
 * a completed profile, otherwise onboarding. Offline falls back to the last
 * server-confirmed state stored on the device.
 */
export async function resolveSignedInRoute(userId: string, consumeReturn = true): Promise<Href> {
  const resume = consumeReturn ? authFlowMemory.takeReturnAfterAuth() : null;
  try {
    const status = await profileApi.onboardingStatus();
    if (status.completed) {
      await markOnboardingCompleted(userId);
      return HOME_ROUTE;
    }
    return resume ?? (await resumeRouteFor(userId));
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unauthenticated') return SIGN_IN_ROUTE;
    if (await isOnboardingCompletedLocally(userId)) return HOME_ROUTE;
    return resume ?? (await resumeRouteFor(userId));
  }
}
