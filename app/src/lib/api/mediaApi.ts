import {
  MediaAccessResponseSchema,
  MediaItemSchema,
  MediaListResponseSchema,
  MediaUploadIntentResponseSchema,
  ROUTES,
  type MediaCategory,
  type MediaConfirmRequest,
  type MediaListQuery,
  type MediaUploadIntentRequest,
} from '@fitzen/contracts';
import { apiRequest } from './client';

const itemPath = (mediaId: string) => ROUTES.media.item.replace(':mediaId', mediaId);
const accessPath = (mediaId: string) => ROUTES.media.access.replace(':mediaId', mediaId);

export const mediaApi = {
  createIntent: async (body: MediaUploadIntentRequest) =>
    MediaUploadIntentResponseSchema.parse(await apiRequest(ROUTES.media.uploadIntents, { method: 'POST', body, auth: true })),

  confirmUpload: async (body: MediaConfirmRequest) =>
    MediaItemSchema.parse(await apiRequest(ROUTES.media.confirmUpload, { method: 'POST', body, auth: true })),

  list: async (query: Partial<MediaListQuery> = {}) => {
    const params = new URLSearchParams();
    if (query.category) params.set('category', query.category);
    if (query.cursor) params.set('cursor', query.cursor);
    if (query.limit) params.set('limit', String(query.limit));
    const suffix = params.size ? `?${params}` : '';
    return MediaListResponseSchema.parse(await apiRequest(`${ROUTES.media.list}${suffix}`, { auth: true }));
  },

  get: async (mediaId: string) => MediaItemSchema.parse(await apiRequest(itemPath(mediaId), { auth: true })),

  access: async (mediaId: string) => MediaAccessResponseSchema.parse(await apiRequest(accessPath(mediaId), { auth: true })),

  remove: (mediaId: string) => apiRequest<void>(itemPath(mediaId), { method: 'DELETE', auth: true }),
};

export type { MediaCategory };
