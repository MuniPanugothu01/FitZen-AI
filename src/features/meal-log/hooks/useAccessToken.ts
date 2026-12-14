import { useEffect, useState } from 'react';
import { getAccessToken } from '@/src/lib/api/client';

/** Access token for loading protected photos; null until fetched or when signed out. */
export function useAccessToken() {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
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
  }, []);
  return token;
}
