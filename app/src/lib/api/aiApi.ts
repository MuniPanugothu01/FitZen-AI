import type { ImageSource } from 'expo-image';
import { PlanStatusResponseSchema, ROUTES } from '@fitzen/contracts';
import { apiRequest } from './client';
import { getApiBaseUrl } from './config';

export const aiApi = {
  getPlan: async () => PlanStatusResponseSchema.parse(await apiRequest(ROUTES.ai.plan, { auth: true })),

  /** 409 while a plan is already being prepared, 429 after the daily limit. */
  regeneratePlan: async () =>
    PlanStatusResponseSchema.parse(await apiRequest(ROUTES.ai.regeneratePlan, { method: 'POST', auth: true })),

  /**
   * Image source for a meal photo. Photos are owner-only, so the request
   * carries the access token; the cache key is the path (photos never change),
   * so a refreshed token does not re-download them.
   */
  planImageSource: (path: string, accessToken: string): ImageSource => ({
    uri: `${getApiBaseUrl()}${path}`,
    headers: { Authorization: `Bearer ${accessToken}` },
    cacheKey: path,
  }),
};
