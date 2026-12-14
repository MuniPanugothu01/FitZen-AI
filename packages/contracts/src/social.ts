import { z } from 'zod';
import { IsoDateTimeSchema } from './common';

export const POST_TEXT_MAX = 500;
export const COMMENT_TEXT_MAX = 300;
export const POST_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
/** Decoded size cap. The app sends a JPEG at most 1080px wide, typically 100-300 KB. */
export const POST_PHOTO_MAX_BYTES = 512 * 1024;
/** JSON body cap for creating a post: base64 of POST_PHOTO_MAX_BYTES plus text and envelope. */
export const POST_BODY_LIMIT = '768kb';
export const POSTS_PAGE_SIZE = 20;

const Base64Schema = (maxBytes: number) =>
  z
    .string()
    .min(1)
    .max(Math.ceil(maxBytes / 3) * 4)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Must be base64.');

/** `PUT /v1/social/me` — the name shown on the caller's posts and comments. */
export const SocialMeUpdateSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(60),
});
export type SocialMeUpdate = z.infer<typeof SocialMeUpdateSchema>;

export const SocialSummarySchema = z.object({
  userId: z.string(),
  displayName: z.string().nullable(),
  posts: z.number().int(),
  followers: z.number().int(),
  following: z.number().int(),
});
export type SocialSummary = z.infer<typeof SocialSummarySchema>;

/** `POST /v1/social/posts` (requires Idempotency-Key). Text, a photo, or both. */
export const CreatePostSchema = z
  .strictObject({
    text: z.string().trim().max(POST_TEXT_MAX).default(''),
    photo: z
      .strictObject({ mimeType: z.enum(POST_PHOTO_MIME_TYPES), data: Base64Schema(POST_PHOTO_MAX_BYTES) })
      .optional(),
  })
  .refine((post) => post.text.length > 0 || post.photo, { message: 'Write something or add a photo.', path: ['text'] });
export type CreatePost = z.input<typeof CreatePostSchema>;

export const PostSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  authorName: z.string(),
  text: z.string(),
  /** Gateway path of the post photo; null for text-only posts. */
  photoUrl: z.string().nullable(),
  likeCount: z.number().int(),
  commentCount: z.number().int(),
  likedByMe: z.boolean(),
  mine: z.boolean(),
  createdAt: IsoDateTimeSchema,
});
export type Post = z.infer<typeof PostSchema>;

export const PostListResponseSchema = z.object({
  posts: z.array(PostSchema),
  /** Pass as `?cursor=` for the next page; null on the last page. */
  nextCursor: z.string().nullable(),
});
export type PostListResponse = z.infer<typeof PostListResponseSchema>;

export const LikeResponseSchema = z.object({
  likeCount: z.number().int(),
  likedByMe: z.boolean(),
});
export type LikeResponse = z.infer<typeof LikeResponseSchema>;

export const CreateCommentSchema = z.strictObject({
  text: z.string().trim().min(1).max(COMMENT_TEXT_MAX),
});

export const CommentSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  authorName: z.string(),
  text: z.string(),
  mine: z.boolean(),
  createdAt: IsoDateTimeSchema,
});
export type Comment = z.infer<typeof CommentSchema>;

export const CommentListResponseSchema = z.object({
  comments: z.array(CommentSchema),
  commentCount: z.number().int(),
});
export type CommentListResponse = z.infer<typeof CommentListResponseSchema>;

export const postPath = (postId: string) => `/v1/social/posts/${postId}`;
export const postPhotoPath = (postId: string) => `/v1/social/posts/${postId}/photo`;
export const postLikePath = (postId: string) => `/v1/social/posts/${postId}/like`;
export const postCommentsPath = (postId: string) => `/v1/social/posts/${postId}/comments`;
