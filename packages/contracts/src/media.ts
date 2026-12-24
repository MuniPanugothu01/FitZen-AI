import { z } from 'zod';
import { IsoDateTimeSchema } from './common';

export const MEDIA_CATEGORIES = [
  'profile_avatar',
  'meal_image',
  'progress_image',
  'workout_image',
  'workout_video',
  'coach_avatar',
  'fitness_image',
] as const;
export const MediaCategorySchema = z.enum(MEDIA_CATEGORIES);
export type MediaCategory = z.infer<typeof MediaCategorySchema>;

export const MEDIA_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime'] as const;
export const MediaMimeTypeSchema = z.enum(MEDIA_MIME_TYPES);
export type MediaMimeType = z.infer<typeof MediaMimeTypeSchema>;

export const MediaIdSchema = z.string().regex(/^[a-f0-9]{24}$/, 'Invalid media id');

export const MediaUploadIntentRequestSchema = z
  .object({
    category: MediaCategorySchema,
    mimeType: MediaMimeTypeSchema,
    fileSize: z.number().int().positive().max(100 * 1024 * 1024),
    purpose: z.string().trim().min(1).max(40).optional(),
    width: z.number().int().positive().max(10_000).optional(),
    height: z.number().int().positive().max(10_000).optional(),
    durationSec: z.number().positive().max(600).optional(),
  })
  .strict();
export type MediaUploadIntentRequest = z.infer<typeof MediaUploadIntentRequestSchema>;

export const MediaUploadIntentResponseSchema = z.object({
  mediaId: MediaIdSchema,
  uploadUrl: z.url(),
  apiKey: z.string().min(1),
  timestamp: z.number().int().positive(),
  signature: z.string().regex(/^[a-f0-9]{40}$/),
  publicId: z.string().min(1),
  resourceType: z.enum(['image', 'video']),
  type: z.literal('authenticated'),
  eager: z.string(),
  overwrite: z.literal('false'),
  expiresAt: IsoDateTimeSchema,
});
export type MediaUploadIntentResponse = z.infer<typeof MediaUploadIntentResponseSchema>;

export const MediaConfirmRequestSchema = z.object({ mediaId: MediaIdSchema }).strict();
export type MediaConfirmRequest = z.infer<typeof MediaConfirmRequestSchema>;

export const MediaDeliverySchema = z.object({
  url: z.url(),
  thumbnailUrl: z.url().nullable(),
  expiresAt: IsoDateTimeSchema,
});
export type MediaDelivery = z.infer<typeof MediaDeliverySchema>;

export const MediaItemSchema = z.object({
  mediaId: MediaIdSchema,
  category: MediaCategorySchema,
  purpose: z.string().nullable(),
  mimeType: MediaMimeTypeSchema,
  fileSize: z.number().int().nonnegative(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  durationSec: z.number().nullable(),
  uploadStatus: z.enum(['pending', 'active', 'delete_pending', 'deleted']),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
  delivery: MediaDeliverySchema.nullable(),
});
export type MediaItem = z.infer<typeof MediaItemSchema>;

export const MediaListQuerySchema = z.object({
  category: MediaCategorySchema.optional(),
  cursor: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type MediaListQuery = z.infer<typeof MediaListQuerySchema>;

export const MediaListResponseSchema = z.object({
  items: z.array(MediaItemSchema),
  nextCursor: z.string().nullable(),
});
export type MediaListResponse = z.infer<typeof MediaListResponseSchema>;

export const MediaAccessResponseSchema = MediaDeliverySchema.extend({
  mediaId: MediaIdSchema,
});
export type MediaAccessResponse = z.infer<typeof MediaAccessResponseSchema>;
