import { AVATAR_BODY_LIMIT, POST_BODY_LIMIT, ROUTES } from '@fitzen/contracts';
import type { RouteEntry } from '../types/service.types';

/** Existing photo contracts plus the media library. The gateway only forwards. */
export const MEDIA_ROUTES: RouteEntry[] = [
  { method: 'GET', path: ROUTES.profile.avatar, upstream: 'profile', auth: true },
  { method: 'PUT', path: ROUTES.profile.avatar, upstream: 'profile', auth: true, bodyLimit: AVATAR_BODY_LIMIT },
  { method: 'DELETE', path: ROUTES.profile.avatar, upstream: 'profile', auth: true },
  { method: 'POST', path: ROUTES.social.posts, upstream: 'social', auth: true, bodyLimit: POST_BODY_LIMIT },
  { method: 'GET', path: ROUTES.social.postPhoto, upstream: 'social', auth: true },
  { method: 'POST', path: ROUTES.media.uploadIntents, upstream: 'media', auth: true, sensitive: true },
  { method: 'POST', path: ROUTES.media.confirmUpload, upstream: 'media', auth: true },
  { method: 'GET', path: ROUTES.media.list, upstream: 'media', auth: true },
  { method: 'GET', path: ROUTES.media.access, upstream: 'media', auth: true },
  { method: 'GET', path: ROUTES.media.item, upstream: 'media', auth: true },
  { method: 'DELETE', path: ROUTES.media.item, upstream: 'media', auth: true, sensitive: true },
];
