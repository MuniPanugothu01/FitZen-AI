import type { DetectedMediaType } from '../images';
import type { ResourceType } from './cloudinary';

export type MediaVariant = { transformation: string; format: string; maxBytes: number };

export type MediaKindPolicy = {
  /** Under the configured root, e.g. `fitzen/users/profiles`. Never taken from the client. */
  folder: string;
  resourceType: ResourceType;
  mimeTypes: readonly DetectedMediaType[];
  maxBytes: number;
  /** Generated at upload; `full` is the default delivered version. */
  variants: Record<'full' | 'thumb', MediaVariant> | Record<'full', MediaVariant>;
  /** Uploads per owner per 24 hours. */
  dailyQuota: number;
  /** Longest image edge accepted at confirmation. */
  maxEdge?: number;
  /** Longest video accepted at confirmation, in seconds. */
  maxDurationSec?: number;
};

const MB = 1024 * 1024;
const jpg = (transformation: string, maxBytes = 5 * MB): MediaVariant => ({ transformation: `${transformation},q_auto,f_jpg`, format: 'jpg', maxBytes });

export const MEDIA_KINDS = {
  profile_avatar: {
    folder: 'users/profiles',
    resourceType: 'image',
    mimeTypes: ['image/jpeg', 'image/png'],
    maxBytes: 256 * 1024,
    variants: { full: jpg('c_limit,w_512,h_512'), thumb: jpg('c_fill,g_auto,w_128,h_128') },
    dailyQuota: 20,
    maxEdge: 4096,
  },
  post_image: {
    folder: 'posts/images',
    resourceType: 'image',
    mimeTypes: ['image/jpeg', 'image/png'],
    maxBytes: 768 * 1024,
    variants: { full: jpg('c_limit,w_1080,h_1080'), thumb: jpg('c_limit,w_400,h_400') },
    dailyQuota: 30,
    maxEdge: 4096,
  },
  meal_image: {
    folder: 'meals/images',
    resourceType: 'image',
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 5 * MB,
    variants: { full: jpg('c_limit,w_1600,h_1600'), thumb: jpg('c_limit,w_400,h_400') },
    dailyQuota: 40,
    maxEdge: 4096,
  },
  progress_image: {
    folder: 'progress/images',
    resourceType: 'image',
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 8 * MB,
    variants: { full: jpg('c_limit,w_2048,h_2048', 8 * MB), thumb: jpg('c_limit,w_400,h_400') },
    dailyQuota: 20,
    maxEdge: 6000,
  },
  workout_image: {
    folder: 'workouts/images',
    resourceType: 'image',
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 5 * MB,
    variants: { full: jpg('c_limit,w_1280,h_1280'), thumb: jpg('c_limit,w_400,h_400') },
    dailyQuota: 50,
    maxEdge: 4096,
  },
  workout_video: {
    folder: 'workouts/videos',
    resourceType: 'video',
    mimeTypes: ['video/mp4', 'video/quicktime'],
    maxBytes: 100 * MB,
    variants: {
      full: { transformation: 'c_limit,w_1280,q_auto,vc_auto', format: 'mp4', maxBytes: 100 * MB },
      thumb: jpg('so_0,c_limit,w_400,h_400'),
    },
    dailyQuota: 10,
    maxDurationSec: 60,
  },
  coach_avatar: {
    folder: 'coaches/profiles',
    resourceType: 'image',
    mimeTypes: ['image/jpeg', 'image/png'],
    maxBytes: 512 * 1024,
    variants: { full: jpg('c_limit,w_512,h_512'), thumb: jpg('c_fill,g_auto,w_128,h_128') },
    dailyQuota: 10,
    maxEdge: 4096,
  },
  fitness_image: {
    folder: 'fitness/images',
    resourceType: 'image',
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 5 * MB,
    variants: { full: jpg('c_limit,w_1280,h_1280'), thumb: jpg('c_limit,w_400,h_400') },
    dailyQuota: 30,
    maxEdge: 4096,
  },
  temporary: {
    folder: 'temporary',
    resourceType: 'image',
    mimeTypes: ['image/jpeg', 'image/png'],
    maxBytes: 1 * MB,
    variants: { full: jpg('c_limit,w_256,h_256') },
    dailyQuota: 20,
    maxEdge: 2048,
  },
} as const satisfies Record<string, MediaKindPolicy>;

/** Categories the new media library accepts. Avatar/post uploads stay on their owning services. */
export const LIBRARY_MEDIA_KINDS = [
  'profile_avatar',
  'meal_image',
  'progress_image',
  'workout_image',
  'workout_video',
  'coach_avatar',
  'fitness_image',
] as const satisfies readonly MediaKind[];
export type LibraryMediaKind = (typeof LIBRARY_MEDIA_KINDS)[number];

export const USER_STORAGE_QUOTA_BYTES = 500 * MB;
export const AI_MEDIA_KINDS = ['meal_image', 'workout_image', 'workout_video'] as const satisfies readonly MediaKind[];

export type MediaKind = keyof typeof MEDIA_KINDS;
export const MEDIA_KIND_NAMES = Object.keys(MEDIA_KINDS) as MediaKind[];

export function variantOf(kind: MediaKind, name: string): MediaVariant {
  const variants = MEDIA_KINDS[kind].variants as Record<string, MediaVariant>;
  return variants[name] ?? variants.full!;
}
