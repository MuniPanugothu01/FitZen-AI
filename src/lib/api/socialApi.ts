import type { ImageSource } from 'expo-image';
import {
  CommentListResponseSchema,
  IDEMPOTENCY_KEY_HEADER,
  LikeResponseSchema,
  PostListResponseSchema,
  PostSchema,
  ROUTES,
  SocialSummarySchema,
  postCommentsPath,
  postLikePath,
  postPath,
  type CreatePost,
} from '@fitzen/contracts';
import { apiRequest } from './client';
import { getApiBaseUrl } from './config';

export const socialApi = {
  summary: async () => SocialSummarySchema.parse(await apiRequest(ROUTES.social.me, { auth: true })),

  /** Sets the name shown on the caller's posts and comments. */
  setDisplayName: async (displayName: string) =>
    SocialSummarySchema.parse(await apiRequest(ROUTES.social.me, { method: 'PUT', body: { displayName }, auth: true })),

  listPosts: async (cursor?: string | null) =>
    PostListResponseSchema.parse(
      await apiRequest(cursor ? `${ROUTES.social.posts}?cursor=${encodeURIComponent(cursor)}` : ROUTES.social.posts, {
        auth: true,
      }),
    ),

  /** Safe to retry with the same key: the server returns the first post. */
  createPost: async (post: CreatePost, idempotencyKey: string) =>
    PostSchema.parse(
      await apiRequest(ROUTES.social.posts, {
        method: 'POST',
        body: post,
        auth: true,
        headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey },
      }),
    ),

  deletePost: (postId: string) => apiRequest<void>(postPath(postId), { method: 'DELETE', auth: true }),

  setLike: async (postId: string, liked: boolean) =>
    LikeResponseSchema.parse(await apiRequest(postLikePath(postId), { method: liked ? 'PUT' : 'DELETE', auth: true })),

  listComments: async (postId: string) =>
    CommentListResponseSchema.parse(await apiRequest(postCommentsPath(postId), { auth: true })),

  addComment: async (postId: string, text: string) =>
    CommentListResponseSchema.parse(await apiRequest(postCommentsPath(postId), { method: 'POST', body: { text }, auth: true })),

  /** Post photos are access-checked, so requests carry the token; ids are unique, so the path is the cache key. */
  photoSource: (path: string, accessToken: string): ImageSource => ({
    uri: `${getApiBaseUrl()}${path}`,
    headers: { Authorization: `Bearer ${accessToken}` },
    cacheKey: path,
  }),
};
