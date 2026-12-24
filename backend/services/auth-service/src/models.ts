import { Schema, type Connection, type InferSchemaType, type Model } from 'mongoose';

const userSchema = new Schema(
  {
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    phone: { type: String, unique: true, sparse: true, trim: true },
    googleId: { type: String, unique: true, sparse: true, trim: true },
    displayName: { type: String, required: true, trim: true, maxlength: 60 },
    passwordHash: { type: String, required: true },
    emailVerifiedAt: { type: Date, default: null },
    phoneVerifiedAt: { type: Date, default: null },
    status: { type: String, enum: ['active', 'disabled'], default: 'active' },
    passwordChangedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'users', strict: 'throw' },
);

const sessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    currentTokenHash: { type: String, required: true },
    previousTokenHashes: { type: [String], default: [] },
    userAgent: { type: String, default: null, maxlength: 200 },
    lastUsedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    revokedReason: {
      type: String,
      enum: ['logout', 'logout_all', 'refresh_reuse', 'password_reset', 'user_revoked', null],
      default: null,
    },
  },
  { timestamps: true, collection: 'sessions', strict: 'throw' },
);
// Remove sessions 7 days after they expire.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

const otpSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    purpose: { type: String, enum: ['verify_email', 'reset_password', 'verify_phone'], required: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    consumedAt: { type: Date, default: null },
    resetTokenHash: { type: String, default: null },
    resetTokenExpiresAt: { type: Date, default: null },
    resetUsedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'otp_codes', strict: 'throw' },
);
otpSchema.index({ userId: 1, purpose: 1, createdAt: -1 });
otpSchema.index({ resetTokenHash: 1 }, { sparse: true });
// Codes are useless after expiry; keep 1 day for auditing attempts.
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

/** Development-only mailbox. Never enabled in production (config refuses it). */
const devMailSchema = new Schema(
  {
    to: { type: String, required: true, index: true },
    subject: { type: String, required: true },
    text: { type: String, required: true },
    kind: { type: String, required: true },
  },
  { timestamps: true, collection: 'dev_mailbox', strict: 'throw' },
);
devMailSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 });

export type UserDoc = InferSchemaType<typeof userSchema>;
export type SessionDoc = InferSchemaType<typeof sessionSchema>;
export type OtpDoc = InferSchemaType<typeof otpSchema>;
export type DevMailDoc = InferSchemaType<typeof devMailSchema>;

export type AuthModels = {
  User: Model<UserDoc>;
  Session: Model<SessionDoc>;
  Otp: Model<OtpDoc>;
  DevMail: Model<DevMailDoc>;
};

export function registerModels(conn: Connection): AuthModels {
  return {
    User: conn.model('User', userSchema),
    Session: conn.model('Session', sessionSchema),
    Otp: conn.model('Otp', otpSchema),
    DevMail: conn.model('DevMail', devMailSchema),
  };
}

/**
 * Older databases have unique email/phone indexes that are not sparse.
 * Phone-only accounts omit email, so those indexes must be dropped before
 * Mongoose recreates the sparse versions. Otherwise startup fails and login
 * returns 502.
 */
export async function reconcileUserIndexes(User: Model<UserDoc>) {
  const existing = await User.collection.indexes().catch((err: { code?: number }) => {
    if (err.code === 26) return [];
    throw err;
  });
  for (const field of ['email', 'phone'] as const) {
    const index = existing.find((item) => item.name === `${field}_1`);
    if (index?.unique && index.sparse !== true) await User.collection.dropIndex(`${field}_1`);
  }
}
