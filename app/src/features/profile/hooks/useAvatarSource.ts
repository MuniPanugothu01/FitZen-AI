import { useEffect, useMemo, useState } from 'react';
import type { ImageSource } from 'expo-image';
import { getAccessToken } from '@/src/lib/api/client';
import { profileApi } from '@/src/lib/api/profileApi';
import { useProfile } from '../context/ProfileContext';

export const DEFAULT_AVATAR = require('../../../../assets/avatars/dummy-user.jpg');

/** The signed-in user's photo, or the default avatar when none is set or it cannot load yet. */
export function useAvatarSource(): ImageSource | number {
  const { profile } = useProfile();
  const userId = profile?.userId ?? null;
  const path = profile?.avatarUrl ?? null;
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    getAccessToken().then(
      (value) => {
        if (!cancelled) setToken(value);
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [path]);

  return useMemo(
    () => (path && userId && token ? profileApi.avatarSource(path, userId, token) : DEFAULT_AVATAR),
    [path, userId, token],
  );
}
