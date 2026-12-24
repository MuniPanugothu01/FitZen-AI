import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import {
  AI_MEDIA_KINDS,
  AppError,
  LIBRARY_MEDIA_KINDS,
  MEDIA_KINDS,
  MediaProviderError,
  detectMediaType,
  notFound,
  parseWith,
  variantOf,
  type CloudinaryClient,
  type LibraryMediaKind,
  type Logger,
  type MediaKindPolicy,
} from '@fitzen/backend-shared';
import {
  MediaConfirmRequestSchema,
  MediaListQuerySchema,
  MediaUploadIntentRequestSchema,
  type MediaAccessResponse,
  type MediaItem,
  type MediaListResponse,
  type MediaUploadIntentResponse,
} from '@fitzen/contracts';
import type { MediaDoc, MediaModels } from './models';

const INTENT_TTL_MS = 10 * 60 * 1000;
const ACCESS_TTL_MS = 5 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_PENDING_MS = 60 * 60 * 1000;
const MAX_DELETE_ATTEMPTS = 10;

const MIME_BY_FORMAT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
};

export type MediaServiceDeps = {
  models: MediaModels;
  client: CloudinaryClient | null;
  rootFolder: string;
  storageQuotaBytes: number;
  logger: Logger;
  now?: () => Date;
};

const invalid = (path: string, message: string) =>
  new AppError(400, 'VALIDATION_FAILED', 'Some fields are invalid.', [{ path, message }]);

export function createMediaService(deps: MediaServiceDeps) {
  const now = deps.now ?? (() => new Date());
  const { Media } = deps.models;

  function requireClient() {
    if (!deps.client) throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Media storage is not configured.');
    return deps.client;
  }

  function iso(value: Date) {
    return value.toISOString();
  }

  function deliveryOf(doc: MediaDoc): MediaItem['delivery'] {
    if (!deps.client || doc.status !== 'active' || !doc.format) return null;
    const kind = doc.category as LibraryMediaKind;
    const full = variantOf(kind, 'full');
    const thumb = (MEDIA_KINDS[kind].variants as Record<string, { transformation: string; format: string }>).thumb;
    const expiresAt = new Date(now().getTime() + ACCESS_TTL_MS);
    return {
      url: deps.client.deliveryUrl(doc.publicId, {
        resourceType: doc.resourceType as 'image' | 'video',
        format: full.format,
        transformation: full.transformation,
        version: undefined,
      }),
      thumbnailUrl: thumb
        ? deps.client.deliveryUrl(doc.publicId, {
            resourceType: doc.resourceType as 'image' | 'video',
            format: thumb.format,
            transformation: thumb.transformation,
          })
        : null,
      expiresAt: iso(expiresAt),
    };
  }

  function present(doc: MediaDoc): MediaItem {
    return {
      mediaId: doc._id.toString(),
      category: doc.category as MediaItem['category'],
      purpose: doc.purpose ?? null,
      mimeType: (doc.mimeType ?? doc.declaredMimeType) as MediaItem['mimeType'],
      fileSize: doc.fileSize ?? doc.declaredBytes,
      width: doc.width ?? null,
      height: doc.height ?? null,
      durationSec: doc.durationSec ?? null,
      uploadStatus: doc.status as MediaItem['uploadStatus'],
      createdAt: iso(doc.createdAt),
      updatedAt: iso(doc.updatedAt),
      delivery: deliveryOf(doc),
    };
  }

  async function owned(userId: string, mediaId: string, statuses: Array<MediaDoc['status']>) {
    if (!Types.ObjectId.isValid(mediaId)) throw notFound();
    const doc = (await Media.findOne({ _id: mediaId, userId, status: { $in: statuses } }).lean()) as MediaDoc | null;
    if (!doc) throw notFound();
    return doc;
  }

  async function destroy(doc: MediaDoc): Promise<boolean> {
    const client = deps.client;
    if (!client) {
      await Media.updateOne({ _id: doc._id }, { $set: { status: 'delete_pending' }, $inc: { deleteAttempts: 1 } });
      return false;
    }
    try {
      await client.destroy(doc.publicId, doc.resourceType as 'image' | 'video');
      await Media.updateOne(
        { _id: doc._id },
        { $set: { status: 'deleted', deletedAt: now() } },
      );
      deps.logger.info({ event: 'media.deleted', operation: 'media.delete', category: doc.category }, 'media deleted');
      return true;
    } catch (err) {
      await Media.updateOne({ _id: doc._id }, { $set: { status: 'delete_pending' }, $inc: { deleteAttempts: 1 } });
      deps.logger.warn(
        { event: 'media.delete_failed', operation: 'media.delete', category: doc.category, errorCode: (err as MediaProviderError).kind, errName: (err as Error).name, errKind: (err as MediaProviderError).kind },
        'media delete failed; will retry',
      );
      return false;
    }
  }

  return {
    async createIntent(userId: string, body: unknown): Promise<MediaUploadIntentResponse> {
      const client = requireClient();
      const input = parseWith(MediaUploadIntentRequestSchema, body);
      const kind = input.category as LibraryMediaKind;
      if (!(LIBRARY_MEDIA_KINDS as readonly string[]).includes(kind)) throw invalid('category', 'Unsupported media category.');
      const policy: MediaKindPolicy = MEDIA_KINDS[kind];
      if (!(policy.mimeTypes as readonly string[]).includes(input.mimeType)) {
        throw invalid('mimeType', 'That file type is not allowed for this category.');
      }
      if (input.fileSize > policy.maxBytes) throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'That file is too large. Choose a smaller one.');
      if (policy.maxEdge && ((input.width && input.width > policy.maxEdge) || (input.height && input.height > policy.maxEdge))) {
        throw invalid('width', 'That image is too large.');
      }
      if (policy.maxDurationSec && input.durationSec && input.durationSec > policy.maxDurationSec) {
        throw invalid('durationSec', 'That video is too long.');
      }

      const since = new Date(now().getTime() - DAY_MS);
      const recent = await Media.countDocuments({ userId, category: kind, createdAt: { $gt: since }, status: { $ne: 'deleted' } });
      if (recent >= policy.dailyQuota) throw new AppError(429, 'RATE_LIMITED', 'You have reached today’s upload limit. Try again tomorrow.');

      const used = await Media.aggregate<{ total: number }>([
        { $match: { userId, status: { $in: ['pending', 'active', 'delete_pending'] } } },
        { $group: { _id: null, total: { $sum: { $ifNull: ['$fileSize', '$declaredBytes'] } } } },
      ]);
      if ((used[0]?.total ?? 0) + input.fileSize > deps.storageQuotaBytes) {
        throw new AppError(429, 'RATE_LIMITED', 'You have reached your media storage limit.');
      }

      const publicId = `${deps.rootFolder}/${policy.folder}/${randomUUID()}`;
      const intentExpiresAt = new Date(now().getTime() + INTENT_TTL_MS);
      const pending = await Media.create({
        userId,
        category: kind,
        purpose: input.purpose ?? null,
        publicId,
        resourceType: policy.resourceType,
        declaredMimeType: input.mimeType,
        declaredBytes: input.fileSize,
        status: 'pending',
        intentExpiresAt,
      });
      const signed = client.createSignedUpload({
        publicId,
        resourceType: policy.resourceType,
        eager: Object.values(policy.variants).map((variant) => variant.transformation),
        timestamp: Math.floor(now().getTime() / 1000),
      });
      deps.logger.info({ event: 'media.intent.created', operation: 'media.upload_intent', category: kind }, 'upload intent created');
      return {
        mediaId: pending._id.toString(),
        uploadUrl: signed.uploadUrl,
        apiKey: signed.apiKey,
        timestamp: signed.timestamp,
        signature: signed.signature,
        publicId: signed.publicId,
        resourceType: signed.resourceType,
        type: signed.type,
        eager: signed.eager,
        overwrite: signed.overwrite,
        expiresAt: iso(intentExpiresAt),
      };
    },

    async confirm(userId: string, body: unknown): Promise<MediaItem> {
      const client = requireClient();
      const { mediaId } = parseWith(MediaConfirmRequestSchema, body);
      const doc = await owned(userId, mediaId, ['pending', 'active']);
      if (doc.status === 'active') return present(doc);
      if (doc.intentExpiresAt.getTime() < now().getTime()) throw invalid('mediaId', 'This upload expired. Start again.');

      const kind = doc.category as LibraryMediaKind;
      const policy: MediaKindPolicy = MEDIA_KINDS[kind];
      let remote;
      try {
        remote = await client.resource(doc.publicId, policy.resourceType);
      } catch (err) {
        if (err instanceof MediaProviderError && err.kind === 'rejected') throw invalid('mediaId', 'The uploaded file could not be verified.');
        deps.logger.warn({ event: 'media.upload.failed', operation: 'media.confirm', errorCode: err instanceof MediaProviderError ? err.kind : 'unavailable' }, 'media confirm failed');
        throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Media storage is unavailable right now. Please try again.');
      }
      if (remote.type !== 'authenticated' || remote.publicId !== doc.publicId) throw invalid('mediaId', 'The uploaded file could not be verified.');
      if (remote.bytes <= 0 || remote.bytes > policy.maxBytes) throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'That file is too large. Choose a smaller one.');
      if (policy.maxEdge && remote.width && remote.height && (remote.width > policy.maxEdge || remote.height > policy.maxEdge)) {
        throw invalid('mediaId', 'That image is too large.');
      }
      if (policy.maxDurationSec && (remote.duration == null || remote.duration > policy.maxDurationSec)) {
        throw invalid('mediaId', 'That video is too long.');
      }
      const expectedMime = MIME_BY_FORMAT[remote.format];
      if (!expectedMime || !(policy.mimeTypes as readonly string[]).includes(expectedMime)) {
        throw invalid('mediaId', 'That file type is not allowed for this category.');
      }
      if (expectedMime !== doc.declaredMimeType) throw invalid('mediaId', 'The uploaded file does not match the declared type.');

      let bytes: Buffer;
      try {
        bytes = (await client.fetchOriginal(doc.publicId, { resourceType: policy.resourceType, format: remote.format, maxBytes: policy.maxBytes })).data;
      } catch (err) {
        if (err instanceof MediaProviderError && err.kind === 'rejected') throw invalid('mediaId', 'The uploaded file could not be verified.');
        deps.logger.warn({ event: 'media.upload.failed', operation: 'media.confirm', errorCode: err instanceof MediaProviderError ? err.kind : 'unavailable' }, 'media confirm failed');
        throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Media storage is unavailable right now. Please try again.');
      }
      const detected = detectMediaType(bytes);
      if (!detected || detected !== expectedMime) throw invalid('mediaId', 'The uploaded file could not be verified.');

      const active = (await Media.findOneAndUpdate(
        { _id: doc._id, userId, status: 'pending' },
        {
          $set: {
            status: 'active',
            assetId: remote.assetId,
            format: remote.format,
            mimeType: detected,
            fileSize: remote.bytes,
            width: remote.width,
            height: remote.height,
            durationSec: remote.duration,
          },
        },
        { returnDocument: 'after' },
      ).lean()) as MediaDoc | null;
      if (!active) {
        const again = await owned(userId, mediaId, ['active']);
        return present(again);
      }
      deps.logger.info({ event: 'media.confirmed', operation: 'media.confirm', category: kind, bytes: remote.bytes }, 'media confirmed');
      return present(active);
    },

    async list(userId: string, query: unknown): Promise<MediaListResponse> {
      const input = parseWith(MediaListQuerySchema, query);
      const filter: Record<string, unknown> = { userId, status: 'active' };
      if (input.category) filter.category = input.category;
      if (input.cursor) {
        try {
          const parsed = JSON.parse(Buffer.from(input.cursor, 'base64url').toString('utf8')) as { t: string; id: string };
          filter.$or = [{ createdAt: { $lt: new Date(parsed.t) } }, { createdAt: new Date(parsed.t), _id: { $lt: parsed.id } }];
        } catch {
          throw invalid('cursor', 'Invalid cursor.');
        }
      }
      const docs = (await Media.find(filter).sort({ createdAt: -1, _id: -1 }).limit(input.limit + 1).lean()) as MediaDoc[];
      const page = docs.slice(0, input.limit);
      const last = page.at(-1);
      return {
        items: page.map(present),
        nextCursor: docs.length > input.limit && last ? Buffer.from(JSON.stringify({ t: last.createdAt.toISOString(), id: last._id.toString() })).toString('base64url') : null,
      };
    },

    async get(userId: string, mediaId: string): Promise<MediaItem> {
      return present(await owned(userId, mediaId, ['active']));
    },

    async access(userId: string, mediaId: string): Promise<MediaAccessResponse> {
      const item = present(await owned(userId, mediaId, ['active']));
      if (!item.delivery) throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Media storage is not configured.');
      return { mediaId: item.mediaId, ...item.delivery };
    },

    async accessForAi(userId: string, mediaId: string): Promise<MediaAccessResponse> {
      const doc = await owned(userId, mediaId, ['active']);
      if (!(AI_MEDIA_KINDS as readonly string[]).includes(doc.category)) throw notFound();
      return this.access(userId, mediaId);
    },

    async remove(userId: string, mediaId: string): Promise<void> {
      const doc = await owned(userId, mediaId, ['active', 'pending', 'delete_pending']);
      await Media.updateOne({ _id: doc._id, userId }, { $set: { status: 'delete_pending' } });
      const ok = await destroy({ ...doc, status: 'delete_pending' });
      if (!ok) throw new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Media deletion is unavailable right now. Please try again.');
    },

    async purgeUser(userId: string): Promise<{ deleted: number; pending: number }> {
      const docs = (await Media.find({ userId, status: { $in: ['pending', 'active', 'delete_pending'] } }).lean()) as MediaDoc[];
      let deleted = 0;
      for (const doc of docs) {
        await Media.updateOne({ _id: doc._id }, { $set: { status: 'delete_pending' } });
        if (await destroy(doc)) deleted += 1;
      }
      return { deleted, pending: docs.length - deleted };
    },

    async sweep(limit = 25): Promise<{ deleted: number; failed: number }> {
      const stale = new Date(now().getTime() - STALE_PENDING_MS);
      const expired = new Date(now().getTime());
      const docs = (await Media.find({
        $or: [
          { status: 'delete_pending', deleteAttempts: { $lt: MAX_DELETE_ATTEMPTS } },
          { status: 'pending', $or: [{ intentExpiresAt: { $lt: expired } }, { updatedAt: { $lt: stale } }] },
        ],
      })
        .sort({ updatedAt: 1 })
        .limit(limit)
        .lean()) as MediaDoc[];
      let deleted = 0;
      for (const doc of docs) {
        await Media.updateOne({ _id: doc._id, status: doc.status }, { $set: { status: 'delete_pending' } });
        if (await destroy(doc)) deleted += 1;
      }
      if (docs.length) deps.logger.info({ event: 'media.sweep', checked: docs.length, deleted }, 'media cleanup run');
      return { deleted, failed: docs.length - deleted };
    },
  };
}

export type MediaService = ReturnType<typeof createMediaService>;

export function startMediaLibrarySweeper(service: MediaService, logger: Logger, intervalMs = 10 * 60 * 1000) {
  const timer = setInterval(() => {
    service.sweep().catch((err: Error) => logger.warn({ event: 'media.sweep_failed', errName: err.name }, 'media cleanup failed'));
  }, intervalMs);
  timer.unref();
  return { stop: () => clearInterval(timer) };
}
