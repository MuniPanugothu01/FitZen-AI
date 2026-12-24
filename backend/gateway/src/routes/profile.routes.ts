import { ROUTES } from '@fitzen/contracts';
import type { RouteEntry } from '../types/service.types';

const o = ROUTES.onboarding;

export const PROFILE_ROUTES: RouteEntry[] = [
  { method: 'PUT', path: o.submit, upstream: 'profile', auth: true },
  { method: 'GET', path: o.status, upstream: 'profile', auth: true },
  { method: 'GET', path: o.draft, upstream: 'profile', auth: true },
  { method: 'PUT', path: o.draft, upstream: 'profile', auth: true },
  { method: 'GET', path: ROUTES.profile.me, upstream: 'profile', auth: true },
  { method: 'PATCH', path: ROUTES.profile.me, upstream: 'profile', auth: true },
  { method: 'PUT', path: ROUTES.profile.googleAvatar, upstream: 'profile', auth: true },
];
