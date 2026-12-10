import type { AuthSessionResponse, PublicUser } from '@fitzen/contracts';
import { clearStoredSession, loadStoredSession, saveStoredSession } from './tokenStorage';

type SessionState = {
  accessToken: string | null;
  accessTokenExpiresAt: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: PublicUser;
};

type Listener = (user: PublicUser | null) => void;

/** Refresh slightly before expiry to avoid sending a token that dies in flight. */
const EXPIRY_SKEW_MS = 30_000;

let state: SessionState | null = null;
const listeners = new Set<Listener>();

const notify = () => listeners.forEach((listener) => listener(state?.user ?? null));

/**
 * Holds the current session. The access token lives in memory only; the
 * refresh token and public user profile are kept in SecureStore.
 */
export const session = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  get user() {
    return state?.user ?? null;
  },

  get refreshToken() {
    return state?.refreshToken ?? null;
  },

  /** Valid (non-expiring) access token, or null when a refresh is needed. */
  get usableAccessToken() {
    if (!state?.accessToken) return null;
    return state.accessTokenExpiresAt - EXPIRY_SKEW_MS > Date.now() ? state.accessToken : null;
  },

  async restore(): Promise<PublicUser | null> {
    const stored = await loadStoredSession();
    if (!stored || Date.parse(stored.refreshTokenExpiresAt) <= Date.now()) {
      if (stored) await clearStoredSession();
      return null;
    }
    state = { ...stored, accessToken: null, accessTokenExpiresAt: 0 };
    notify();
    return stored.user;
  },

  async set(response: AuthSessionResponse) {
    state = {
      accessToken: response.tokens.accessToken,
      accessTokenExpiresAt: Date.parse(response.tokens.accessTokenExpiresAt),
      refreshToken: response.tokens.refreshToken,
      refreshTokenExpiresAt: response.tokens.refreshTokenExpiresAt,
      user: response.user,
    };
    await saveStoredSession({
      refreshToken: state.refreshToken,
      refreshTokenExpiresAt: state.refreshTokenExpiresAt,
      user: state.user,
    });
    notify();
  },

  async clear() {
    state = null;
    await clearStoredSession();
    notify();
  },
};
