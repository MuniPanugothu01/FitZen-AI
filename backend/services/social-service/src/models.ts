import { Schema, type Connection } from 'mongoose';

/** Public name per user, set by the user (shown on their posts and comments). */
const memberSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    displayName: { type: String, required: true },
  },
  { timestamps: true, collection: 'members', strict: 'throw' },
);

const postSchema = new Schema(
  {
    authorId: { type: String, required: true },
    text: { type: String, default: '' },
    hasPhoto: { type: Boolean, required: true },
    likeCount: { type: Number, required: true, default: 0 },
    commentCount: { type: Number, required: true, default: 0 },
    /** Client Idempotency-Key, so a retried create returns the first post. */
    clientKey: { type: String, required: true },
    /** Hash of the create request; a reused key with a different body is rejected. */
    requestHash: { type: String, required: true },
  },
  { timestamps: true, collection: 'posts', strict: 'throw' },
);
postSchema.index({ authorId: 1, createdAt: -1, _id: -1 });
postSchema.index({ authorId: 1, clientKey: 1 }, { unique: true });

/** Photo bytes live apart from posts so feed queries stay small. */
const postPhotoSchema = new Schema(
  {
    postId: { type: String, required: true, unique: true },
    mimeType: { type: String, enum: ['image/jpeg', 'image/png'], required: true },
    bytes: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true, collection: 'post_photos', strict: 'throw' },
);

const likeSchema = new Schema(
  {
    postId: { type: String, required: true },
    userId: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'likes', strict: 'throw' },
);
likeSchema.index({ postId: 1, userId: 1 }, { unique: true });

const commentSchema = new Schema(
  {
    postId: { type: String, required: true },
    authorId: { type: String, required: true },
    text: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'comments', strict: 'throw' },
);
commentSchema.index({ postId: 1, createdAt: 1 });

const followSchema = new Schema(
  {
    followerId: { type: String, required: true },
    followeeId: { type: String, required: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'follows', strict: 'throw' },
);
followSchema.index({ followerId: 1, followeeId: 1 }, { unique: true });

export function registerModels(conn: Connection) {
  return {
    Member: conn.model('Member', memberSchema),
    Post: conn.model('Post', postSchema),
    PostPhoto: conn.model('PostPhoto', postPhotoSchema),
    Like: conn.model('Like', likeSchema),
    Comment: conn.model('Comment', commentSchema),
    Follow: conn.model('Follow', followSchema),
  };
}

export type SocialModels = ReturnType<typeof registerModels>;
