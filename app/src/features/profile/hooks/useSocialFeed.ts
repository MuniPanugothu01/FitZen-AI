import { useCallback, useEffect, useRef, useState } from 'react';
import type { CreatePost, Post, SocialSummary } from '@fitzen/contracts';
import { useAuth } from '@/src/features/auth/context/AuthContext';
import { getAccessToken } from '@/src/lib/api/client';
import { describeApiError } from '@/src/lib/api/errors';
import { socialApi } from '@/src/lib/api/socialApi';
import { useProfile } from '../context/ProfileContext';

type FeedState = {
  userId: string;
  summary: SocialSummary | null;
  posts: Post[];
  nextCursor: string | null;
  /** Token for loading post photos. */
  photoToken: string | null;
  error: string | null;
  loaded: boolean;
};

/**
 * The caller's feed (their posts and those of people they follow) plus
 * follower counts. Every change is applied only after the server confirms it.
 */
export function useSocialFeed(enabled: boolean) {
  const { user } = useAuth();
  const { profile } = useProfile();
  const userId = user?.id ?? null;
  const displayName = profile?.displayName ?? null;
  const [state, setState] = useState<FeedState | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const activeUser = useRef<string | null>(null);
  const seq = useRef(0);
  const current = state && state.userId === userId ? state : null;

  const patch = useCallback((uid: string, update: (s: FeedState) => FeedState) => {
    setState((s) => (s && s.userId === uid ? update(s) : s));
  }, []);

  const load = useCallback(async (uid: string, name: string | null) => {
    const requestId = ++seq.current;
    try {
      let [summary, page] = await Promise.all([socialApi.summary(), socialApi.listPosts()]);
      if (name && summary.displayName !== name) {
        summary = await socialApi.setDisplayName(name);
        page = await socialApi.listPosts();
      }
      const photoToken = await getAccessToken().catch(() => null);
      if (seq.current !== requestId || activeUser.current !== uid) return;
      setState({ userId: uid, summary, posts: page.posts, nextCursor: page.nextCursor, photoToken, error: null, loaded: true });
    } catch (err) {
      if (seq.current !== requestId || activeUser.current !== uid) return;
      const error = describeApiError(err);
      setState((s) =>
        s && s.userId === uid
          ? { ...s, error }
          : { userId: uid, summary: null, posts: [], nextCursor: null, photoToken: null, error, loaded: true },
      );
    }
  }, []);

  useEffect(() => {
    activeUser.current = userId;
    if (!enabled || !userId) return;
    void load(userId, displayName);
  }, [enabled, userId, displayName, load]);

  const refresh = useCallback(async () => {
    if (userId) await load(userId, displayName);
  }, [userId, displayName, load]);

  const loadMore = useCallback(async () => {
    const cursor = current?.nextCursor;
    if (!userId || !cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await socialApi.listPosts(cursor);
      patch(userId, (s) => ({
        ...s,
        posts: [...s.posts, ...page.posts.filter((p) => !s.posts.some((q) => q.id === p.id))],
        nextCursor: page.nextCursor,
      }));
    } catch (err) {
      patch(userId, (s) => ({ ...s, error: describeApiError(err) }));
    } finally {
      setLoadingMore(false);
    }
  }, [userId, current?.nextCursor, loadingMore, patch]);

  const createPost = useCallback(
    async (post: CreatePost, idempotencyKey: string) => {
      if (!userId) throw new Error('Not signed in.');
      const created = await socialApi.createPost(post, idempotencyKey);
      patch(userId, (s) => ({
        ...s,
        posts: s.posts.some((p) => p.id === created.id) ? s.posts : [created, ...s.posts],
        summary: s.summary ? { ...s.summary, posts: s.summary.posts + 1 } : s.summary,
      }));
      return created;
    },
    [userId, patch],
  );

  const setLike = useCallback(
    async (postId: string, liked: boolean) => {
      if (!userId) return;
      const result = await socialApi.setLike(postId, liked);
      patch(userId, (s) => ({ ...s, posts: s.posts.map((p) => (p.id === postId ? { ...p, ...result } : p)) }));
    },
    [userId, patch],
  );

  const deletePost = useCallback(
    async (postId: string) => {
      if (!userId) return;
      await socialApi.deletePost(postId);
      patch(userId, (s) => ({
        ...s,
        posts: s.posts.filter((p) => p.id !== postId),
        summary: s.summary ? { ...s.summary, posts: Math.max(0, s.summary.posts - 1) } : s.summary,
      }));
    },
    [userId, patch],
  );

  const setCommentCount = useCallback(
    (postId: string, commentCount: number) => {
      if (!userId) return;
      patch(userId, (s) => ({ ...s, posts: s.posts.map((p) => (p.id === postId ? { ...p, commentCount } : p)) }));
    },
    [userId, patch],
  );

  return {
    summary: current?.summary ?? null,
    posts: current?.posts ?? [],
    hasMore: Boolean(current?.nextCursor),
    photoToken: current?.photoToken ?? null,
    error: current?.error ?? null,
    loading: enabled && Boolean(userId) && !current?.loaded,
    loadingMore,
    refresh,
    loadMore,
    createPost,
    setLike,
    deletePost,
    setCommentCount,
  };
}

export type SocialFeed = ReturnType<typeof useSocialFeed>;
