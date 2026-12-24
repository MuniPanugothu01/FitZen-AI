import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AvatarUpload, ProfileResponse, ProfileUpdate } from '@fitzen/contracts';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { currentGoogleIdToken } from '@/src/features/auth/utils/googleSignIn';
import { profileApi } from '@/src/lib/api/profileApi';
import { ApiError } from '@/src/lib/api/errors';
import { loadCachedProfile, saveCachedProfile } from '../data/profileCache';

/**
 * `missing` means the server has no profile yet (onboarding not completed).
 * `error` only occurs when there is nothing to show; a failed refresh over
 * existing data keeps `ready` and sets `error`.
 */
export type ProfileStatus = 'loading' | 'ready' | 'missing' | 'error';

type ProfileState = {
  userId: string;
  response: ProfileResponse | null;
  status: ProfileStatus;
  error: ApiError | null;
  /** Data came from the device cache and has not been confirmed this session. */
  fromCache: boolean;
  refreshing: boolean;
};

type ProfileContextValue = {
  status: ProfileStatus | 'signedOut';
  profile: ProfileResponse['profile'] | null;
  targets: ProfileResponse['targets'] | null;
  error: ApiError | null;
  fromCache: boolean;
  refreshing: boolean;
  /** Refetches. Without `force`, skips when data was fetched in the last 30 s. */
  refresh: (options?: { force?: boolean }) => Promise<void>;
  /** Saves on the server first; local state changes only after it confirms. */
  update: (update: ProfileUpdate) => Promise<ProfileResponse>;
  /** Uploads a new photo; `avatarUrl` changes only after the server confirms. */
  uploadAvatar: (photo: AvatarUpload) => Promise<ProfileResponse>;
  /** Adopts a response the server just returned (e.g. onboarding submit). */
  setConfirmed: (response: ProfileResponse) => void;
};

const FRESH_FOR_MS = 30_000;
const ProfileContext = createContext<ProfileContextValue | null>(null);

const asApiError = (err: unknown) =>
  err instanceof ApiError ? err : new ApiError('unknown', 'Something went wrong. Please try again.');

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [state, setState] = useState<ProfileState | null>(null);
  const activeUser = useRef<string | null>(null);
  const seq = useRef(0);
  const lastFetchedAt = useRef(0);
  const googlePhotoImport = useRef<{ userId: string; done: Promise<void> } | null>(null);

  // State left over from a previous account is never exposed.
  const current = state && state.userId === userId ? state : null;

  const load = useCallback(async (uid: string, markRefreshing = true) => {
    const requestId = ++seq.current;
    if (markRefreshing) setState((s) => (s && s.userId === uid ? { ...s, refreshing: true } : s));
    try {
      let response = await profileApi.getProfile();
      if (seq.current !== requestId || activeUser.current !== uid) return;
      if (response.profile.userId !== uid) return;
      if (!response.profile.avatarUrl) {
        // A second profile load can start while the Google photo is still importing.
        // Wait for that import, otherwise this load saves the empty avatar and the dummy stays.
        if (googlePhotoImport.current?.userId !== uid) {
          googlePhotoImport.current = {
            userId: uid,
            done: (async () => {
              const idToken = await currentGoogleIdToken();
              if (idToken) await profileApi.importGoogleAvatar(idToken).catch(() => undefined);
            })(),
          };
        }
        await googlePhotoImport.current.done;
        if (seq.current !== requestId || activeUser.current !== uid) return;
        response = await profileApi.getProfile();
        if (seq.current !== requestId || activeUser.current !== uid) return;
        if (response.profile.userId !== uid) return;
      }
      lastFetchedAt.current = Date.now();
      setState({ userId: uid, response, status: 'ready', error: null, fromCache: false, refreshing: false });
      void saveCachedProfile(uid, response);
    } catch (err) {
      if (seq.current !== requestId || activeUser.current !== uid) return;
      const error = asApiError(err);
      if (error.code === 'PROFILE_NOT_FOUND') {
        setState({ userId: uid, response: null, status: 'missing', error: null, fromCache: false, refreshing: false });
        return;
      }
      setState((s) =>
        s && s.userId === uid && s.response
          ? { ...s, error, refreshing: false }
          : { userId: uid, response: null, status: 'error', error, fromCache: false, refreshing: false },
      );
    }
  }, []);

  useEffect(() => {
    activeUser.current = userId;
    lastFetchedAt.current = 0;
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const cached = await loadCachedProfile(userId);
      if (cancelled) return;
      if (cached) {
        setState((s) =>
          s && s.userId === userId && s.response
            ? s
            : { userId, response: cached.response, status: 'ready', error: null, fromCache: true, refreshing: true },
        );
      }
      await load(userId, false);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, load]);

  const refresh = useCallback(
    async (options?: { force?: boolean }) => {
      if (!userId) return;
      if (!options?.force && Date.now() - lastFetchedAt.current < FRESH_FOR_MS) return;
      await load(userId);
    },
    [userId, load],
  );

  const setConfirmed = useCallback((response: ProfileResponse) => {
    const uid = activeUser.current;
    if (!uid || response.profile.userId !== uid) return;
    seq.current += 1;
    lastFetchedAt.current = Date.now();
    setState({ userId: uid, response, status: 'ready', error: null, fromCache: false, refreshing: false });
    void saveCachedProfile(uid, response);
  }, []);

  const update = useCallback(
    async (patch: ProfileUpdate) => {
      const base = current?.response;
      if (!userId || !base) throw new ApiError('not_found', 'Your profile is not loaded yet.');
      if (current?.fromCache) {
        throw new ApiError('network', "Can't reach FitZen right now. Check your connection and try again.");
      }
      const response = await profileApi.updateProfile(patch, base.profile.version);
      setConfirmed(response);
      return response;
    },
    [userId, current, setConfirmed],
  );

  const uploadAvatar = useCallback(
    async (photo: AvatarUpload) => {
      if (!userId || !current?.response) throw new ApiError('not_found', 'Your profile is not loaded yet.');
      const response = await profileApi.uploadAvatar(photo);
      setConfirmed(response);
      return response;
    },
    [userId, current, setConfirmed],
  );

  const value = useMemo<ProfileContextValue>(
    () => ({
      status: !userId ? 'signedOut' : (current?.status ?? 'loading'),
      profile: current?.response?.profile ?? null,
      targets: current?.response?.targets ?? null,
      error: current?.error ?? null,
      fromCache: current?.fromCache ?? false,
      refreshing: current?.refreshing ?? false,
      refresh,
      update,
      uploadAvatar,
      setConfirmed,
    }),
    [userId, current, refresh, update, uploadAvatar, setConfirmed],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error('useProfile must be used within ProfileProvider');
  return context;
}
