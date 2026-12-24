import { ROUTES } from '@fitzen/contracts';
import type { RouteEntry } from '../types/service.types';

const a = ROUTES.auth;

export const AUTH_ROUTES: RouteEntry[] = [
  { method: 'POST', path: a.google, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.refresh, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.requestPhoneOtp, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.verifyPhoneOtp, upstream: 'auth', auth: false, sensitive: true },
  { method: 'POST', path: a.logout, upstream: 'auth', auth: true },
  { method: 'POST', path: a.logoutAll, upstream: 'auth', auth: true },
  { method: 'GET', path: a.me, upstream: 'auth', auth: true },
  { method: 'GET', path: a.sessions, upstream: 'auth', auth: true },
  { method: 'DELETE', path: `${a.sessions}/:sessionId`, upstream: 'auth', auth: true },
  { method: 'GET', path: ROUTES.dev.mailbox, upstream: 'auth', auth: false, devOnly: true },
];
