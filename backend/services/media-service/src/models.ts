import { Schema, type Connection, type InferSchemaType, type Model } from 'mongoose';
import { LIBRARY_MEDIA_KINDS } from '@fitzen/backend-shared';

const mediaSchema = new Schema(
  {
    userId: { type: String, required: true },
    category: { type: String, enum: LIBRARY_MEDIA_KINDS, required: true },
    purpose: { type: String, default: null },
    publicId: { type: String, required: true, unique: true },
    assetId: { type: String, default: null },
    resourceType: { type: String, enum: ['image', 'video'], required: true },
    format: { type: String, default: null },
    mimeType: { type: String, default: null },
    fileSize: { type: Number, default: null },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    durationSec: { type: Number, default: null },
    declaredMimeType: { type: String, required: true },
    declaredBytes: { type: Number, required: true },
    status: { type: String, enum: ['pending', 'active', 'delete_pending', 'deleted'], required: true },
    intentExpiresAt: { type: Date, required: true },
    deleteAttempts: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'media_items', strict: 'throw' },
);

mediaSchema.index({ userId: 1, status: 1, createdAt: -1, _id: -1 });
mediaSchema.index({ userId: 1, category: 1, createdAt: -1 });
mediaSchema.index({ status: 1, updatedAt: 1 });

export type MediaDoc = InferSchemaType<typeof mediaSchema> & { _id: { toString(): string }; createdAt: Date; updatedAt: Date };
export type MediaModel = Model<InferSchemaType<typeof mediaSchema>>;

export function registerMediaModels(conn: Connection) {
  return { Media: conn.model('MediaItem', mediaSchema) as unknown as MediaModel };
}

export type MediaModels = ReturnType<typeof registerMediaModels>;
