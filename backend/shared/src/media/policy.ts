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
  },
  post_image: {
    folder: 'posts/images',
    resourceType: 'image',
    mimeTypes: ['image/jpeg', 'image/png'],
    maxBytes: 768 * 1024,
    variants: { full: jpg('c_limit,w_1080,h_1080'), thumb: jpg('c_limit,w_400,h_400') },
    dailyQuota: 30,
  },
  workout_image: {
    folder: 'workouts/images',
    resourceType: 'image',
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 5 * MB,
    variants: { full: jpg('c_limit,w_1280,h_1280'), thumb: jpg('c_limit,w_400,h_400') },
    dailyQuota: 50,
  },
  workout_video: {
    folder: 'workouts/videos',
    resourceType: 'video',
    mimeTypes: ['video/mp4', 'video/quicktime'],
    maxBytes: 100 * MB,
    variants: { full: { transformation: 'c_limit,w_1280,q_auto,vc_auto', format: 'mp4', maxBytes: 100 * MB } },
    dailyQuota: 10,
  },
  temporary: {
    folder: 'temporary',
    resourceType: 'image',
    mimeTypes: ['image/jpeg', 'image/png'],
    maxBytes: 1 * MB,
    variants: { full: jpg('c_limit,w_256,h_256') },
    dailyQuota: 20,
  },
} as const satisfies Record<string, MediaKindPolicy>;

export type MediaKind = keyof typeof MEDIA_KINDS;
export const MEDIA_KIND_NAMES = Object.keys(MEDIA_KINDS) as MediaKind[];

export function variantOf(kind: MediaKind, name: string): MediaVariant {
  const variants = MEDIA_KINDS[kind].variants as Record<string, MediaVariant>;
  return variants[name] ?? variants.full!;
}
