import { ROUTES } from '@fitzen/contracts';
import type { RouteEntry } from '../types/service.types';

const s = ROUTES.social;

/** Social routes that are not photo uploads; photos live in media.routes.ts. */
export const SOCIAL_ROUTES: RouteEntry[] = [
  { method: 'GET', path: s.me, upstream: 'social', auth: true },
  { method: 'PUT', path: s.me, upstream: 'social', auth: true },
  { method: 'GET', path: s.posts, upstream: 'social', auth: true },
  { method: 'DELETE', path: s.post, upstream: 'social', auth: true },
  { method: 'PUT', path: s.like, upstream: 'social', auth: true },
  { method: 'DELETE', path: s.like, upstream: 'social', auth: true },
  { method: 'GET', path: s.comments, upstream: 'social', auth: true },
  { method: 'POST', path: s.comments, upstream: 'social', auth: true },
  { method: 'PUT', path: s.follow, upstream: 'social', auth: true },
  { method: 'DELETE', path: s.follow, upstream: 'social', auth: true },
];
