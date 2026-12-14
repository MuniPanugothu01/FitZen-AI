import { AVATAR_BODY_LIMIT, POST_BODY_LIMIT, ROUTES } from '@fitzen/contracts';

export type Upstream = 'auth' | 'profile' | 'ai' | 'social' | 'nutrition';
export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type RouteEntry = {
  method: Method;
  /** Express path pattern; forwarded to the upstream unchanged. */
  path: string;
  upstream: Upstream;
  /** Requires a valid access token. */
  auth: boolean;
  /** Stricter per-IP limit for credential and code endpoints. */
  sensitive?: boolean;
  devOnly?: boolean;
  /** Larger JSON body cap, parsed only after authentication (auth routes only). */
  bodyLimit?: string;
  /** Upstream timeout override for routes that wait on a live AI provider. */
  timeoutMs?: number;
};

const LIVE_AI_TIMEOUT_MS = 30_000;

const a = ROUTES.auth;
const o = ROUTES.onboarding;
const s = ROUTES.social;
const n = ROUTES.nutrition;

/**
 * The only paths the mobile app can reach. Anything not listed is a 404 at
 * the gateway and never touches a service.
 */
export const ROUTE_TABLE: RouteEntry[] = [
  { method: 'POST', path: a.register, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.verifyEmail, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.resendVerification, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.login, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.refresh, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.forgotPassword, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.verifyResetCode, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.resetPassword, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.logout, upstream: 'auth', auth: true },
  { method: 'POST', path: a.logoutAll, upstream: 'auth', auth: true },
  { method: 'GET', path: a.me, upstream: 'auth', auth: true },
  { method: 'GET', path: a.sessions, upstream: 'auth', auth: true },
  { method: 'DELETE', path: `${a.sessions}/:sessionId`, upstream: 'auth', auth: true },

  { method: 'PUT', path: o.submit, upstream: 'profile', auth: true },
  { method: 'GET', path: o.status, upstream: 'profile', auth: true },
  { method: 'GET', path: o.draft, upstream: 'profile', auth: true },
  { method: 'PUT', path: o.draft, upstream: 'profile', auth: true },
  { method: 'GET', path: ROUTES.profile.me, upstream: 'profile', auth: true },
  { method: 'PATCH', path: ROUTES.profile.me, upstream: 'profile', auth: true },
  { method: 'GET', path: ROUTES.profile.avatar, upstream: 'profile', auth: true },
  { method: 'PUT', path: ROUTES.profile.avatar, upstream: 'profile', auth: true, bodyLimit: AVATAR_BODY_LIMIT },
  { method: 'DELETE', path: ROUTES.profile.avatar, upstream: 'profile', auth: true },

  { method: 'GET', path: ROUTES.ai.plan, upstream: 'ai', auth: true },
  { method: 'POST', path: ROUTES.ai.regeneratePlan, upstream: 'ai', auth: true },
  { method: 'GET', path: ROUTES.ai.planImage, upstream: 'ai', auth: true },
  { method: 'POST', path: ROUTES.ai.foodEstimate, upstream: 'ai', auth: true, timeoutMs: LIVE_AI_TIMEOUT_MS },
  { method: 'POST', path: ROUTES.ai.foodSuggest, upstream: 'ai', auth: true, timeoutMs: LIVE_AI_TIMEOUT_MS },
  { method: 'GET', path: ROUTES.ai.foodPhoto, upstream: 'ai', auth: true, timeoutMs: LIVE_AI_TIMEOUT_MS },

  { method: 'GET', path: n.day, upstream: 'nutrition', auth: true },
  { method: 'POST', path: n.entries, upstream: 'nutrition', auth: true },
  { method: 'DELETE', path: n.entry, upstream: 'nutrition', auth: true },
  { method: 'GET', path: n.recent, upstream: 'nutrition', auth: true },
  { method: 'GET', path: n.history, upstream: 'nutrition', auth: true },
  { method: 'GET', path: n.favorites, upstream: 'nutrition', auth: true },
  { method: 'PUT', path: n.favorites, upstream: 'nutrition', auth: true },
  { method: 'DELETE', path: n.favorite, upstream: 'nutrition', auth: true },
  { method: 'GET', path: n.foodSearch, upstream: 'nutrition', auth: true },

  { method: 'GET', path: s.me, upstream: 'social', auth: true },
  { method: 'PUT', path: s.me, upstream: 'social', auth: true },
  { method: 'GET', path: s.posts, upstream: 'social', auth: true },
  { method: 'POST', path: s.posts, upstream: 'social', auth: true, bodyLimit: POST_BODY_LIMIT },
  { method: 'DELETE', path: s.post, upstream: 'social', auth: true },
  { method: 'GET', path: s.postPhoto, upstream: 'social', auth: true },
  { method: 'PUT', path: s.like, upstream: 'social', auth: true },
  { method: 'DELETE', path: s.like, upstream: 'social', auth: true },
  { method: 'GET', path: s.comments, upstream: 'social', auth: true },
  { method: 'POST', path: s.comments, upstream: 'social', auth: true },
  { method: 'PUT', path: s.follow, upstream: 'social', auth: true },
  { method: 'DELETE', path: s.follow, upstream: 'social', auth: true },

  { method: 'GET', path: ROUTES.dev.mailbox, upstream: 'auth', auth: false, devOnly: true },
];

/** Paths whose bodies skip the global 100kb parser and use their route's `bodyLimit`. */
export const LARGE_BODY_PATHS = [
  ...new Set(ROUTE_TABLE.filter((route) => route.bodyLimit && route.auth).map((route) => route.path)),
];
