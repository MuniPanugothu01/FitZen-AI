import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AuthSessionResponse, PublicUser } from '@fitzen/contracts';
import { authApi } from '@/src/lib/api/authApi';
import { refreshSession } from '@/src/lib/api/client';
import { session } from '@/src/lib/api/session';
import { signOutGoogle } from '@/src/features/auth/utils/googleSignIn';
import { clearOnboardingCompleted } from '@/src/features/onboarding/data/onboardingStatusCache';
import { clearCachedProfile } from '@/src/features/profile/data/profileCache';

export type AuthStatus = 'restoring' | 'signedIn' | 'signedOut';

type AuthContextValue = {
  status: AuthStatus;
  user: PublicUser | null;
  /** Stores tokens returned by verify-email / login. */
  completeSignIn: (response: AuthSessionResponse) => Promise<void>;
  /** Revokes the session on the server (best effort) and clears local tokens. */
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('restoring');
  const [user, setUser] = useState<PublicUser | null>(null);

  useEffect(() => {
    const unsubscribe = session.subscribe((next) => {
      setUser(next);
      setStatus(next ? 'signedIn' : 'signedOut');
    });

    let cancelled = false;
    (async () => {
      const restored = await session.restore();
      if (cancelled) return;
      if (!restored) {
        setStatus('signedOut');
        return;
      }
      // Validate the stored session; a rejected refresh clears it (listener
      // flips to signedOut). Offline keeps the cached user signed in.
      refreshSession().catch(() => undefined);
    })();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const completeSignIn = useCallback(async (response: AuthSessionResponse) => {
    await session.set(response);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Local sign-out still proceeds; the server session expires on its own.
    }
    await Promise.all([clearOnboardingCompleted(), clearCachedProfile(), signOutGoogle()]);
    await session.clear();
  }, []);

  const value = useMemo(
    () => ({ status, user, completeSignIn, signOut }),
    [status, user, completeSignIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
