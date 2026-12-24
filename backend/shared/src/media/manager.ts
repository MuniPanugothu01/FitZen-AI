import { randomUUID } from 'node:crypto';
import { Schema, type Connection, type InferSchemaType, type Model } from 'mongoose';
import { AppError } from '../errors';
import { detectMediaType } from '../images';
import type { Logger } from '../logger';
import { MediaProviderError, type CloudinaryClient } from './cloudinary';
import { MEDIA_KINDS, MEDIA_KIND_NAMES, variantOf, type MediaKind } from './policy';

/**
 * Metadata for one stored file. Bytes live in Cloudinary; only what is needed
 * to deliver, authorize and clean up is kept here (no secrets, no EXIF).
 */
const mediaAssetSchema = new Schema(
  {
    ownerId: { type: String, required: true },
    kind: { type: String, enum: MEDIA_KIND_NAMES, required: true },
    /** The record this file belongs to (user id for avatars, post id for post photos). */
    entityId: { type: String, required: true },
    provider: { type: String, enum: ['cloudinary'], required: true },
    publicId: { type: String, required: true, unique: true },
    resourceType: { type: String, enum: ['image', 'video'], required: true },
    deliveryType: { type: String, enum: ['authenticated'], required: true },
    secureUrl: { type: String, default: null },
    version: { type: Number, default: null },
    format: { type: String, default: null },
    bytes: { type: Number, default: null },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    /** pending → active → delete_pending → deleted. `delete_pending` is retried by `sweep`. */
    status: { type: String, enum: ['pending', 'active', 'delete_pending', 'deleted'], required: true },
    deleteAttempts: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'media_assets', strict: 'throw' },
);
mediaAssetSchema.index({ ownerId: 1, kind: 1, createdAt: -1 });
mediaAssetSchema.index({ kind: 1, entityId: 1, status: 1 });
mediaAssetSchema.index({ status: 1, updatedAt: 1 });

export type MediaAssetDoc = InferSchemaType<typeof mediaAssetSchema> & { _id: unknown };
export type MediaAssetModel = Model<InferSchemaType<typeof mediaAssetSchema>>;

export function registerMediaAssetModel(conn: Connection): MediaAssetModel {
  return conn.model('MediaAsset', mediaAssetSchema) as unknown as MediaAssetModel;
}

const STALE_PENDING_MS = 60 * 60 * 1000;
const MAX_DELETE_ATTEMPTS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

export type MediaManagerDeps = {
  model: MediaAssetModel;
  client: CloudinaryClient;
  /** Top-level folder, e.g. `fitzen` in production and `fitzen-dev` locally. */
  rootFolder: string;
  logger: Logger;
  now?: () => Date;
};

export type UploadInput = {
  ownerId: string;
  kind: MediaKind;
  entityId: string;
  bytes: Buffer;
  /** What the client claimed; must match the bytes. */
  declaredMimeType?: string;
  /** Stricter per-route cap (e.g. the contract's avatar limit). */
  maxBytes?: number;
};

const invalidFile = (message: string) => new AppError(400, 'VALIDATION_FAILED', 'Some fields are invalid.', [{ path: 'data', message }]);

export function createMediaManager(deps: MediaManagerDeps) {
  const { model, client, logger } = deps;
  const now = deps.now ?? (() => new Date());
  if (!/^[a-z0-9][a-z0-9_-]{0,40}$/.test(deps.rootFolder)) throw new Error('Invalid media root folder');

  /** Removes the file from Cloudinary; on failure leaves it `delete_pending` for `sweep`. */
  async function destroy(asset: MediaAssetDoc): Promise<boolean> {
    try {
      await client.destroy(asset.publicId, asset.resourceType as 'image' | 'video');
      await model.updateOne({ _id: asset._id }, { $set: { status: 'deleted' } });
      logger.info({ event: 'media.deleted', operation: 'media.delete', kind: asset.kind }, 'media deleted');
      return true;
    } catch (err) {
      await model.updateOne({ _id: asset._id }, { $set: { status: 'delete_pending' }, $inc: { deleteAttempts: 1 } });
      logger.warn(
        { event: 'media.delete_failed', operation: 'media.delete', kind: asset.kind, errorCode: (err as MediaProviderError).kind, errName: (err as Error).name, errKind: (err as MediaProviderError).kind },
        'media delete failed; will retry',
      );
      return false;
    }
  }

  return {
    /**
     * Validates and stores one file. Type is decided from the bytes; folder
     * and public id are server-generated. Returns the active asset.
     */
    async upload(input: UploadInput): Promise<MediaAssetDoc> {
      const policy = MEDIA_KINDS[input.kind];
      const limit = Math.min(policy.maxBytes, input.maxBytes ?? Number.POSITIVE_INFINITY);
      if (input.bytes.length === 0) throw invalidFile('The file is empty.');
      if (input.bytes.length > limit) throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'That file is too large. Choose a smaller one.');
      const detected = detectMediaType(input.bytes);
      const allowed = policy.mimeTypes as readonly string[];
      if (!detected || !allowed.includes(detected) || (input.declaredMimeType && input.declaredMimeType !== detected)) {
        throw invalidFile(`Expected ${allowed.map((m) => m.split('/')[1]!.toUpperCase()).join(' or ')}.`);
      }

      const since = new Date(now().getTime() - DAY_MS);
      const recent = await model.countDocuments({ ownerId: input.ownerId, kind: input.kind, createdAt: { $gt: since } });
      if (recent >= policy.dailyQuota) {
        logger.warn({ event: 'media.quota_exceeded', kind: input.kind }, 'media upload quota reached');
        throw new AppError(429, 'RATE_LIMITED', 'You have reached today’s upload limit. Try again tomorrow.');
      }

      const publicId = `${deps.rootFolder}/${policy.folder}/${randomUUID()}`;
      const pending = await model.create({
        ownerId: input.ownerId,
        kind: input.kind,
        entityId: input.entityId,
        provider: 'cloudinary',
        publicId,
        resourceType: policy.resourceType,
        deliveryType: 'authenticated',
        status: 'pending',
      });
      const started = Date.now();
      try {
        const uploaded = await client.upload({
          bytes: input.bytes,
          mimeType: detected,
          publicId,
          resourceType: policy.resourceType,
          eager: Object.values(policy.variants).map((v) => v.transformation),
        });
        const active = await model.findOneAndUpdate(
          { _id: pending._id, status: 'pending' },
          {
            $set: {
              status: 'active',
              version: uploaded.version,
              format: uploaded.format,
              bytes: uploaded.bytes,
              width: uploaded.width,
              height: uploaded.height,
              secureUrl: uploaded.secureUrl,
            },
          },
          { returnDocument: 'after' },
        ).lean();
        if (!active) throw new Error('media record changed during upload');
        logger.info(
          { event: 'media.upload.completed', kind: input.kind, publicId, bytes: uploaded.bytes, durationMs: Date.now() - started },
          'media uploaded',
        );
        return active as MediaAssetDoc;
      } catch (err) {
        // A timed-out upload may still have landed, so the record is kept for the sweep to delete.
        await model.updateOne({ _id: pending._id }, { $set: { status: 'delete_pending' } }).catch(() => {});
        logger.warn(
          {
            event: 'media.upload.failed',
            operation: 'media.upload',
            kind: input.kind,
            errorCode: err instanceof MediaProviderError ? err.kind : 'internal',
            errName: (err as Error).name,
            errKind: err instanceof MediaProviderError ? err.kind : 'internal',
            durationMs: Date.now() - started,
          },
          'media upload failed',
        );
        if (err instanceof MediaProviderError && err.kind === 'rate_limited') {
          throw new AppError(429, 'RATE_LIMITED', 'Uploads are busy right now. Please try again in a minute.');
        }
        if (err instanceof MediaProviderError && err.kind === 'auth') {
          throw new AppError(
            503,
            'UPSTREAM_UNAVAILABLE',
            'Photo upload is unavailable right now. Try posting without a photo, or try again later.',
          );
        }
        throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Photo upload is unavailable right now. Please try again.');
      }
    },

    /** Undo an upload whose owning record could not be saved. */
    async discard(asset: MediaAssetDoc): Promise<void> {
      await model.updateOne({ _id: asset._id }, { $set: { status: 'delete_pending' } });
      await destroy(asset);
    },

    /** The owner's active file for an entity (newest first), or null. */
    async findActive(filter: { ownerId: string; kind: MediaKind; entityId: string }): Promise<MediaAssetDoc | null> {
      return (await model
        .findOne({ ownerId: filter.ownerId, kind: filter.kind, entityId: filter.entityId, status: 'active' })
        .sort({ createdAt: -1 })
        .lean()) as MediaAssetDoc | null;
    },

    /**
     * Retires the owner's active files for an entity, except `keepId`.
     * Ownership is part of the query, so another user's files never match.
     */
    async release(filter: { ownerId: string; kind: MediaKind; entityId: string; keepId?: unknown }): Promise<number> {
      const query: Record<string, unknown> = { ownerId: filter.ownerId, kind: filter.kind, entityId: filter.entityId, status: 'active' };
      if (filter.keepId) query._id = { $ne: filter.keepId };
      const assets = (await model.find(query).lean()) as MediaAssetDoc[];
      for (const asset of assets) {
        await model.updateOne({ _id: asset._id, status: 'active' }, { $set: { status: 'delete_pending' } });
        await destroy(asset);
      }
      return assets.length;
    },

    /** Bytes of a derived version, fetched server-side through a signed URL. */
    async deliver(asset: MediaAssetDoc, variantName = 'full') {
      const kind = asset.kind as MediaKind;
      const variant = variantOf(kind, variantName);
      return client.fetchDerived(asset.publicId, {
        resourceType: asset.resourceType as 'image' | 'video',
        format: variant.format,
        transformation: variant.transformation,
        maxBytes: variant.maxBytes,
      });
    },

    /** Retries failed deletes and cleans up uploads abandoned mid-way. Bounded per run. */
    async sweep(limit = 25): Promise<{ deleted: number; failed: number }> {
      const stale = new Date(now().getTime() - STALE_PENDING_MS);
      const assets = (await model
        .find({
          $or: [
            { status: 'delete_pending', deleteAttempts: { $lt: MAX_DELETE_ATTEMPTS } },
            { status: 'pending', updatedAt: { $lt: stale } },
          ],
        })
        .sort({ updatedAt: 1 })
        .limit(limit)
        .lean()) as MediaAssetDoc[];
      let deleted = 0;
      for (const asset of assets) if (await destroy(asset)) deleted += 1;
      if (assets.length) logger.info({ event: 'media.sweep', checked: assets.length, deleted }, 'media cleanup run');
      return { deleted, failed: assets.length - deleted };
    },
  };
}

export type MediaManager = ReturnType<typeof createMediaManager>;

/** Runs `sweep` periodically without keeping the process alive. */
export function startMediaSweeper(manager: MediaManager, logger: Logger, intervalMs = 10 * 60 * 1000) {
  const timer = setInterval(() => {
    manager.sweep().catch((err: Error) => logger.warn({ event: 'media.sweep_failed', errName: err.name }, 'media cleanup failed'));
  }, intervalMs);
  timer.unref();
  return { stop: () => clearInterval(timer) };
}
