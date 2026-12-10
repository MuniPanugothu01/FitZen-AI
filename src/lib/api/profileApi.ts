import {
  IDEMPOTENCY_KEY_HEADER,
  OnboardingDraftResponseSchema,
  OnboardingStatusResponseSchema,
  ProfileResponseSchema,
  ROUTES,
  type OnboardingDraft,
  type OnboardingPayload,
  type ProfileUpdate,
} from '@fitzen/contracts';
import { apiRequest } from './client';

export const profileApi = {
  onboardingStatus: async () =>
    OnboardingStatusResponseSchema.parse(await apiRequest(ROUTES.onboarding.status, { auth: true })),

  getDraft: async () => OnboardingDraftResponseSchema.parse(await apiRequest(ROUTES.onboarding.draft, { auth: true })),

  saveDraft: (draft: OnboardingDraft) =>
    apiRequest<unknown>(ROUTES.onboarding.draft, { method: 'PUT', body: draft, auth: true }),

  /** Safe to retry with the same key: the server replays the first result. */
  submitOnboarding: async (payload: OnboardingPayload, idempotencyKey: string) =>
    ProfileResponseSchema.parse(
      await apiRequest(ROUTES.onboarding.submit, {
        method: 'PUT',
        body: payload,
        auth: true,
        headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey },
      }),
    ),

  getProfile: async () => ProfileResponseSchema.parse(await apiRequest(ROUTES.profile.me, { auth: true })),

  /** Fails with a `conflict` error when the profile changed since `expectedVersion`. */
  updateProfile: async (update: ProfileUpdate, expectedVersion: number) =>
    ProfileResponseSchema.parse(
      await apiRequest(ROUTES.profile.me, {
        method: 'PATCH',
        body: update,
        auth: true,
        headers: { 'if-match': String(expectedVersion) },
      }),
    ),
};
