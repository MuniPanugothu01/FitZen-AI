import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import {
  CreateCommentSchema,
  CreatePostSchema,
  POST_PHOTO_MAX_BYTES,
  POST_PHOTO_MIME_TYPES,
  POSTS_PAGE_SIZE,
  SocialMeUpdateSchema,
  postPhotoPath,
  type Comment,
  type CommentListResponse,
  type LikeResponse,
  type Post,
  type PostListResponse,
  type SocialSummary,
} from '@fitzen/contracts';
import { AppError, hasImageSignature, parseWith, type Logger, type MediaManager } from '@fitzen/backend-shared';
import type { SocialModels } from './models';

const OBJECT_ID = /^[a-f0-9]{24}$/;
const DEFAULT_NAME = 'FitZen member';
const COMMENTS_SHOWN = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

const notFound = () => new AppError(404, 'NOT_FOUND', 'Post not found.');

type PostDoc = {
  _id: Types.ObjectId;
  authorId: string;
  text: string;
  hasPhoto: boolean;
  likeCount: number;
  commentCount: number;
  createdAt: Date;
};

export type SocialDeps = {
  models: SocialModels;
  logger: Logger;
  postsPerDay: number;
  /** Cloudinary media; null keeps photos in MongoDB (local development). */
  media?: MediaManager | null;
  now?: () => Date;
};

function encodeCursor(post: PostDoc) {
  return Buffer.from(`${post.createdAt.toISOString()}|${String(post._id)}`).toString('base64url');
}

function decodeCursor(cursor: string) {
  const [iso, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  const at = new Date(iso ?? '');
  if (!id || !OBJECT_ID.test(id) || Number.isNaN(at.getTime())) {
    throw new AppError(400, 'VALIDATION_FAILED', 'Some fields are invalid.', [{ path: 'cursor', message: 'Invalid cursor' }]);
  }
  return { at, id: new Types.ObjectId(id) };
}

const isDuplicateKey = (err: unknown) => (err as { code?: number }).code === 11000;

/**
 * Posts are visible to their author and to the author's followers. Anything
 * else is reported as not found, so post ids reveal nothing.
 */
export function createSocialService(deps: SocialDeps) {
  const { models, logger } = deps;
  const media = deps.media ?? null;
  const now = deps.now ?? (() => new Date());
  const { Member, Post, PostPhoto, Like, Comment, Follow } = models;

  async function namesFor(ids: string[]) {
    const members = await Member.find({ userId: { $in: [...new Set(ids)] } }, { userId: 1, displayName: 1 }).lean();
    return new Map(members.map((m) => [m.userId, m.displayName]));
  }

  async function canView(viewerId: string, authorId: string) {
    return viewerId === authorId || Boolean(await Follow.exists({ followerId: viewerId, followeeId: authorId }));
  }

  async function visiblePost(viewerId: string, postId: string): Promise<PostDoc> {
    if (!OBJECT_ID.test(postId)) throw notFound();
    const post = (await Post.findById(postId).lean()) as PostDoc | null;
    if (!post || !(await canView(viewerId, post.authorId))) throw notFound();
    return post;
  }

  async function toPosts(viewerId: string, posts: PostDoc[]): Promise<Post[]> {
    if (posts.length === 0) return [];
    const ids = posts.map((p) => String(p._id));
    const [names, likes] = await Promise.all([
      namesFor(posts.map((p) => p.authorId)),
      Like.find({ userId: viewerId, postId: { $in: ids } }, { postId: 1 }).lean(),
    ]);
    const liked = new Set(likes.map((l) => l.postId));
    return posts.map((p) => {
      const id = String(p._id);
      return {
        id,
        authorId: p.authorId,
        authorName: names.get(p.authorId) ?? DEFAULT_NAME,
        text: p.text,
        photoUrl: p.hasPhoto ? postPhotoPath(id) : null,
        likeCount: p.likeCount,
        commentCount: p.commentCount,
        likedByMe: liked.has(id),
        mine: p.authorId === viewerId,
        createdAt: p.createdAt.toISOString(),
      };
    });
  }

  const service = {
    async summary(userId: string): Promise<SocialSummary> {
      const [member, posts, followers, following] = await Promise.all([
        Member.findOne({ userId }, { displayName: 1 }).lean(),
        Post.countDocuments({ authorId: userId }),
        Follow.countDocuments({ followeeId: userId }),
        Follow.countDocuments({ followerId: userId }),
      ]);
      return { userId, displayName: member?.displayName ?? null, posts, followers, following };
    },

    async setMe(userId: string, body: unknown) {
      const { displayName } = parseWith(SocialMeUpdateSchema, body);
      await Member.updateOne({ userId }, { $set: { displayName } }, { upsert: true });
      return service.summary(userId);
    },

    /** The caller's posts and those of people they follow, newest first. */
    async listPosts(viewerId: string, cursor?: string): Promise<PostListResponse> {
      const followees = (await Follow.find({ followerId: viewerId }, { followeeId: 1 }).lean()).map((f) => f.followeeId);
      const filter: Record<string, unknown> = { authorId: { $in: [viewerId, ...followees] } };
      if (cursor) {
        const { at, id } = decodeCursor(cursor);
        filter.$or = [{ createdAt: { $lt: at } }, { createdAt: at, _id: { $lt: id } }];
      }
      const docs = (await Post.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(POSTS_PAGE_SIZE + 1)
        .lean()) as PostDoc[];
      const page = docs.slice(0, POSTS_PAGE_SIZE);
      return {
        posts: await toPosts(viewerId, page),
        nextCursor: docs.length > POSTS_PAGE_SIZE ? encodeCursor(page.at(-1)!) : null,
      };
    },

    async createPost(userId: string, idempotencyKey: string, body: unknown): Promise<{ status: 200 | 201; post: Post }> {
      const input = parseWith(CreatePostSchema, body);
      const requestHash = createHash('sha256')
        .update(JSON.stringify([input.text, input.photo?.mimeType ?? null, input.photo?.data ?? null]))
        .digest('hex');

      const replay = async () => {
        const existing = (await Post.findOne({ authorId: userId, clientKey: idempotencyKey }).lean()) as
          | (PostDoc & { requestHash: string })
          | null;
        if (!existing) return null;
        if (existing.requestHash !== requestHash) {
          throw new AppError(422, 'IDEMPOTENCY_KEY_REUSED', 'This request key was already used for a different post.');
        }
        return { status: 200 as const, post: (await toPosts(userId, [existing]))[0]! };
      };
      const replayed = await replay();
      if (replayed) return replayed;

      let photo: { mimeType: (typeof POST_PHOTO_MIME_TYPES)[number]; data: Buffer } | null = null;
      if (input.photo) {
        const data = Buffer.from(input.photo.data, 'base64');
        if (data.length > POST_PHOTO_MAX_BYTES) {
          throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'That photo is too large. Choose a smaller one.');
        }
        if (!hasImageSignature(data, input.photo.mimeType)) {
          throw new AppError(400, 'VALIDATION_FAILED', 'Some fields are invalid.', [
            { path: 'photo.data', message: 'Expected a JPEG or PNG image.' },
          ]);
        }
        photo = { mimeType: input.photo.mimeType, data };
      }

      const recent = await Post.countDocuments({ authorId: userId, createdAt: { $gt: new Date(now().getTime() - DAY_MS) } });
      if (recent >= deps.postsPerDay) {
        throw new AppError(429, 'RATE_LIMITED', 'You’ve reached today’s post limit. Try again tomorrow.');
      }

      let created;
      try {
        created = await Post.create({
          authorId: userId,
          text: input.text,
          hasPhoto: Boolean(photo),
          clientKey: idempotencyKey,
          requestHash,
        });
      } catch (err) {
        if (isDuplicateKey(err)) {
          const concurrent = await replay();
          if (concurrent) return concurrent;
        }
        throw err;
      }
      if (photo) {
        const postId = String(created._id);
        try {
          if (media) {
            await media.upload({
              ownerId: userId,
              kind: 'post_image',
              entityId: postId,
              bytes: photo.data,
              declaredMimeType: photo.mimeType,
              maxBytes: POST_PHOTO_MAX_BYTES,
            });
          } else {
            await PostPhoto.create({ postId, mimeType: photo.mimeType, bytes: photo.data.length, data: photo.data });
          }
        } catch (err) {
          await Post.deleteOne({ _id: created._id });
          throw err;
        }
      }
      logger.info({ event: 'social.post.created', postId: String(created._id), hasPhoto: Boolean(photo) }, 'post created');
      return { status: 201, post: (await toPosts(userId, [created.toObject() as PostDoc]))[0]! };
    },

    async deletePost(userId: string, postId: string) {
      if (!OBJECT_ID.test(postId)) throw notFound();
      const deleted = await Post.findOneAndDelete({ _id: postId, authorId: userId });
      if (!deleted) throw notFound();
      await Promise.all([PostPhoto.deleteOne({ postId }), Like.deleteMany({ postId }), Comment.deleteMany({ postId })]);
      // Ownership was proven above; a failed provider delete is retried by the sweep.
      if (media && deleted.hasPhoto) await media.release({ ownerId: userId, kind: 'post_image', entityId: postId }).catch(() => {});
      logger.info({ event: 'social.post.deleted', postId }, 'post deleted');
    },

    /** Visible to the author and followers only. Falls back to photos stored before Cloudinary. */
    async getPhoto(viewerId: string, postId: string) {
      const post = await visiblePost(viewerId, postId);
      if (!post.hasPhoto) throw new AppError(404, 'NOT_FOUND', 'Photo not found.');
      if (media) {
        const asset = await media.findActive({ ownerId: post.authorId, kind: 'post_image', entityId: postId });
        if (asset) {
          try {
            return await media.deliver(asset);
          } catch (err) {
            logger.warn({ event: 'social.photo.delivery_failed', errName: (err as Error).name }, 'post photo delivery failed');
            throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'This photo is unavailable right now. Please try again.');
          }
        }
      }
      // Not lean, so `data` arrives as a Buffer.
      const photo = await PostPhoto.findOne({ postId });
      if (!photo) throw new AppError(404, 'NOT_FOUND', 'Photo not found.');
      return { mimeType: photo.mimeType, data: photo.data as Buffer };
    },

    async setLike(viewerId: string, postId: string, liked: boolean): Promise<LikeResponse> {
      await visiblePost(viewerId, postId);
      if (liked) {
        try {
          await Like.create({ postId, userId: viewerId });
          await Post.updateOne({ _id: postId }, { $inc: { likeCount: 1 } });
        } catch (err) {
          if (!isDuplicateKey(err)) throw err;
        }
      } else {
        const { deletedCount } = await Like.deleteOne({ postId, userId: viewerId });
        if (deletedCount) await Post.updateOne({ _id: postId }, { $inc: { likeCount: -1 } });
      }
      const fresh = (await Post.findById(postId, { likeCount: 1 }).lean()) as { likeCount: number } | null;
      return { likeCount: Math.max(0, fresh?.likeCount ?? 0), likedByMe: liked };
    },

    async listComments(viewerId: string, postId: string): Promise<CommentListResponse> {
      const post = await visiblePost(viewerId, postId);
      const docs = (await Comment.find({ postId }).sort({ createdAt: -1 }).limit(COMMENTS_SHOWN).lean()).reverse();
      const names = await namesFor(docs.map((c) => c.authorId));
      const comments: Comment[] = docs.map((c) => ({
        id: String(c._id),
        authorId: c.authorId,
        authorName: names.get(c.authorId) ?? DEFAULT_NAME,
        text: c.text,
        mine: c.authorId === viewerId,
        createdAt: (c.createdAt as Date).toISOString(),
      }));
      return { comments, commentCount: post.commentCount };
    },

    async addComment(viewerId: string, postId: string, body: unknown): Promise<CommentListResponse> {
      const { text } = parseWith(CreateCommentSchema, body);
      await visiblePost(viewerId, postId);
      await Comment.create({ postId, authorId: viewerId, text });
      await Post.updateOne({ _id: postId }, { $inc: { commentCount: 1 } });
      return service.listComments(viewerId, postId);
    },

    async setFollow(viewerId: string, targetId: string, following: boolean) {
      if (!OBJECT_ID.test(targetId) || targetId === viewerId) {
        throw new AppError(400, 'VALIDATION_FAILED', 'Some fields are invalid.', [{ path: 'userId', message: 'Choose another member.' }]);
      }
      if (following) {
        if (!(await Member.exists({ userId: targetId }))) throw new AppError(404, 'NOT_FOUND', 'Member not found.');
        try {
          await Follow.create({ followerId: viewerId, followeeId: targetId });
        } catch (err) {
          if (!isDuplicateKey(err)) throw err;
        }
      } else {
        await Follow.deleteOne({ followerId: viewerId, followeeId: targetId });
      }
      return service.summary(viewerId);
    },
  };
  return service;
}

export type SocialService = ReturnType<typeof createSocialService>;
