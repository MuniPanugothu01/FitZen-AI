import { ROUTES } from '@fitzen/contracts';

export type Upstream = 'auth' | 'profile';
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
};

const a = ROUTES.auth;
const o = ROUTES.onboarding;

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

  { method: 'GET', path: ROUTES.dev.mailbox, upstream: 'auth', auth: false, devOnly: true },
];
