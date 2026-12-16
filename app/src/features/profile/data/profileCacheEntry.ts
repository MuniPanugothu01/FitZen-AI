import { z } from 'zod';
import { ProfileResponseSchema, type ProfileResponse } from '@fitzen/contracts';

export const PROFILE_CACHE_VERSION = 1;

const CacheEntrySchema = z.object({
  v: z.literal(PROFILE_CACHE_VERSION),
  userId: z.string().min(1),
  savedAt: z.string(),
  response: ProfileResponseSchema,
});
export type ProfileCacheEntry = z.infer<typeof CacheEntrySchema>;

/**
 * Offline copy of the last confirmed profile. Health conditions and injuries
 * are never written to device storage, so the cached copy shows them empty.
 */
export function toCacheEntry(userId: string, response: ProfileResponse, now: Date = new Date()): ProfileCacheEntry {
  return {
    v: PROFILE_CACHE_VERSION,
    userId,
    savedAt: now.toISOString(),
    response: {
      ...response,
      profile: { ...response.profile, healthConditions: [], injuries: [] },
    },
  };
}

/** Returns the cached response only if it is well-formed and belongs to `userId`. */
export function readCacheEntry(raw: string | null, userId: string): ProfileCacheEntry | null {
  if (!raw) return null;
  try {
    const parsed = CacheEntrySchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    if (parsed.data.userId !== userId || parsed.data.response.profile.userId !== userId) return null;
    return parsed.data;
  } catch {
    return null;
  }
}
