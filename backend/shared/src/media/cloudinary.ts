import { createHash } from 'node:crypto';
import type { Logger } from '../logger';

export type CloudinaryConfig = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

export type ResourceType = 'image' | 'video';
/** `authenticated`: originals and derived versions are reachable only through signed URLs. */
export type DeliveryType = 'authenticated';

export type UploadRequest = {
  bytes: Buffer;
  mimeType: string;
  publicId: string;
  resourceType: ResourceType;
  /** Derived versions generated at upload time (authenticated assets cannot be transformed on the fly). */
  eager: string[];
};

export type UploadResult = {
  publicId: string;
  version: number;
  format: string;
  resourceType: ResourceType;
  bytes: number;
  width: number | null;
  height: number | null;
  secureUrl: string;
  eagerUrls: string[];
};

export type MediaProviderErrorKind = 'auth' | 'rejected' | 'rate_limited' | 'timeout' | 'unavailable';

/** Provider failure. The message is safe for logs; provider response bodies are never included. */
export class MediaProviderError extends Error {
  constructor(
    readonly kind: MediaProviderErrorKind,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'MediaProviderError';
  }
}

const CLOUD_NAME = /^[a-z0-9_-]{1,64}$/i;
const PUBLIC_ID = /^[a-z0-9][a-z0-9/_-]{0,250}$/;
const TRANSFORMATION = /^[a-z0-9_,.:/-]{1,200}$/i;

function classifyStatus(status: number): MediaProviderError {
  if (status === 401 || status === 403) return new MediaProviderError('auth', 'Media provider rejected credentials', status);
  if (status === 420 || status === 429) return new MediaProviderError('rate_limited', 'Media provider rate limit reached', status);
  if (status >= 500) return new MediaProviderError('unavailable', 'Media provider unavailable', status);
  return new MediaProviderError('rejected', 'Media provider rejected the request', status);
}

/** First 8 characters of the URL-safe base64 SHA-1 of `<transformation>/<public id>.<format>` + secret. */
export function deliverySignature(toSign: string, apiSecret: string): string {
  const digest = createHash('sha1').update(toSign + apiSecret).digest('base64').replace(/\+/g, '-').replace(/\//g, '_');
  return `s--${digest.slice(0, 8)}--`;
}

/** Cloudinary upload signature: SHA-1 hex of sorted `key=value` pairs plus the API secret. */
export function uploadSignature(params: Record<string, string>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .filter((key) => params[key] !== '')
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return createHash('sha1').update(toSign + apiSecret).digest('hex');
}

export type SignedUpload = {
  uploadUrl: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  publicId: string;
  resourceType: ResourceType;
  type: DeliveryType;
  eager: string;
  overwrite: 'false';
};

export type RemoteAsset = {
  publicId: string;
  assetId: string | null;
  format: string;
  resourceType: ResourceType;
  type: string;
  bytes: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  version: number;
};

/**
 * Minimal Cloudinary client over the REST API (server-side only). Uploads and
 * deletes use HTTP Basic auth over TLS; delivery URLs for authenticated
 * assets are signed here. The API secret never leaves this module.
 */
export function createCloudinaryClient(config: CloudinaryConfig, logger?: Logger) {
  if (!CLOUD_NAME.test(config.cloudName)) throw new Error('Invalid Cloudinary cloud name');
  const fetchImpl = config.fetchImpl ?? fetch;
  const timeoutMs = config.timeoutMs ?? 20_000;
  const auth = `Basic ${Buffer.from(`${config.apiKey}:${config.apiSecret}`).toString('base64')}`;
  const api = (path: string) => `https://api.cloudinary.com/v1_1/${config.cloudName}/${path}`;

  async function call(url: string, init: RequestInit): Promise<Record<string, unknown>> {
    let res: Response;
    try {
      res = await fetchImpl(url, { ...init, headers: { authorization: auth, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(timeoutMs) });
    } catch (err) {
      const name = (err as Error).name;
      throw name === 'TimeoutError' || name === 'AbortError'
        ? new MediaProviderError('timeout', 'Media provider timed out')
        : new MediaProviderError('unavailable', 'Media provider unreachable');
    }
    if (!res.ok) throw classifyStatus(res.status);
    return (await res.json().catch(() => ({}))) as Record<string, unknown>;
  }

  function deliveryUrl(
    publicId: string,
    options: { resourceType: ResourceType; format: string; version?: number; transformation?: string },
  ): string {
    if (!PUBLIC_ID.test(publicId)) throw new Error('Invalid public id');
    if (options.transformation && !TRANSFORMATION.test(options.transformation)) throw new Error('Invalid transformation');
    if (!/^[a-z0-9]{2,5}$/.test(options.format)) throw new Error('Invalid format');
    const source = `${publicId}.${options.format}`;
    const toSign = [options.transformation, source].filter(Boolean).join('/');
    const signature = deliverySignature(toSign, config.apiSecret);
    return [
      `https://res.cloudinary.com/${config.cloudName}/${options.resourceType}/authenticated`,
      signature,
      options.transformation,
      options.version ? `v${options.version}` : null,
      source,
    ]
      .filter(Boolean)
      .join('/');
  }

  return {
    cloudName: config.cloudName,
    apiKey: config.apiKey,

    /** Short-lived signed fields for a client-side upload. The API secret stays in this process. */
    createSignedUpload(request: { publicId: string; resourceType: ResourceType; eager: string[]; timestamp: number }): SignedUpload {
      if (!PUBLIC_ID.test(request.publicId)) throw new Error('Invalid public id');
      for (const t of request.eager) if (!TRANSFORMATION.test(t)) throw new Error('Invalid transformation');
      const eager = request.eager.join('|');
      const params = {
        eager,
        overwrite: 'false',
        public_id: request.publicId,
        timestamp: String(request.timestamp),
        type: 'authenticated',
      };
      return {
        uploadUrl: api(`${request.resourceType}/upload`),
        apiKey: config.apiKey,
        timestamp: request.timestamp,
        signature: uploadSignature(params, config.apiSecret),
        publicId: request.publicId,
        resourceType: request.resourceType,
        type: 'authenticated',
        eager,
        overwrite: 'false',
      };
    },

    /** Admin API lookup used to verify a client upload. */
    async resource(publicId: string, resourceType: ResourceType): Promise<RemoteAsset> {
      if (!PUBLIC_ID.test(publicId)) throw new Error('Invalid public id');
      const body = await call(api(`resources/${resourceType}/authenticated/${publicId}`), { method: 'GET' });
      const result: RemoteAsset = {
        publicId: String(body.public_id ?? ''),
        assetId: typeof body.asset_id === 'string' ? body.asset_id : null,
        format: String(body.format ?? ''),
        resourceType,
        type: String(body.type ?? ''),
        bytes: Number(body.bytes ?? 0),
        width: typeof body.width === 'number' ? body.width : null,
        height: typeof body.height === 'number' ? body.height : null,
        duration: typeof body.duration === 'number' ? body.duration : null,
        version: Number(body.version ?? 0),
      };
      if (result.publicId !== publicId || !result.version) {
        throw new MediaProviderError('rejected', 'Media provider returned an unexpected asset');
      }
      return result;
    },

    async upload(request: UploadRequest): Promise<UploadResult> {
      if (!PUBLIC_ID.test(request.publicId)) throw new Error('Invalid public id');
      for (const t of request.eager) if (!TRANSFORMATION.test(t)) throw new Error('Invalid transformation');
      const form = new FormData();
      form.set('file', new Blob([new Uint8Array(request.bytes)], { type: request.mimeType }), 'upload');
      form.set('public_id', request.publicId);
      form.set('type', 'authenticated');
      form.set('overwrite', 'false');
      if (request.eager.length) {
        form.set('eager', request.eager.join('|'));
        form.set('eager_async', 'false');
      }
      const started = Date.now();
      const body = await call(api(`${request.resourceType}/upload`), { method: 'POST', body: form });
      const eager = Array.isArray(body.eager) ? (body.eager as { secure_url?: string }[]) : [];
      const result: UploadResult = {
        publicId: String(body.public_id ?? ''),
        version: Number(body.version ?? 0),
        format: String(body.format ?? ''),
        resourceType: request.resourceType,
        bytes: Number(body.bytes ?? request.bytes.length),
        width: typeof body.width === 'number' ? body.width : null,
        height: typeof body.height === 'number' ? body.height : null,
        secureUrl: String(body.secure_url ?? ''),
        eagerUrls: eager.map((e) => String(e.secure_url ?? '')),
      };
      if (result.publicId !== request.publicId || !result.version) {
        throw new MediaProviderError('rejected', 'Media provider returned an unexpected asset');
      }
      logger?.info(
        { event: 'media.provider.uploaded', publicId: result.publicId, bytes: result.bytes, durationMs: Date.now() - started },
        'media uploaded',
      );
      return result;
    },

    /** Deletes an asset and its derived versions; `not found` counts as deleted. */
    async destroy(publicId: string, resourceType: ResourceType): Promise<'deleted' | 'not_found'> {
      if (!PUBLIC_ID.test(publicId)) throw new Error('Invalid public id');
      const form = new URLSearchParams({ public_id: publicId, type: 'authenticated', invalidate: 'true' });
      const body = await call(api(`${resourceType}/destroy`), { method: 'POST', body: form });
      if (body.result === 'ok') return 'deleted';
      if (body.result === 'not found') return 'not_found';
      throw new MediaProviderError('rejected', 'Media provider did not delete the asset');
    },

    deliveryUrl,

    /** Fetches the original authenticated asset for content validation. */
    async fetchOriginal(
      publicId: string,
      options: { resourceType: ResourceType; format: string; maxBytes: number },
    ): Promise<{ data: Buffer; mimeType: string }> {
      return fetchSigned(deliveryUrl(publicId, options), options.maxBytes);
    },

    /**
     * Fetches a derived version server-side (fixed host, signed path built from
     * stored metadata, so no caller-controlled URL is ever requested).
     */
    async fetchDerived(
      publicId: string,
      options: { resourceType: ResourceType; format: string; transformation: string; maxBytes: number },
    ): Promise<{ data: Buffer; mimeType: string }> {
      return fetchSigned(deliveryUrl(publicId, options), options.maxBytes);
    },

    /** Read-only credential check (Admin API). */
    async ping(): Promise<void> {
      await call(api('ping'), { method: 'GET' });
    },
  };

  async function fetchSigned(url: string, maxBytes: number): Promise<{ data: Buffer; mimeType: string }> {
    let res: Response;
    try {
      res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs), redirect: 'error' });
    } catch (err) {
      const name = (err as Error).name;
      throw name === 'TimeoutError' ? new MediaProviderError('timeout', 'Media delivery timed out') : new MediaProviderError('unavailable', 'Media delivery failed');
    }
    if (!res.ok) throw classifyStatus(res.status);
    const mimeType = (res.headers.get('content-type') ?? '').split(';')[0]!.trim();
    if (!/^(image|video)\//.test(mimeType)) throw new MediaProviderError('rejected', 'Media delivery returned an unexpected type');
    const data = Buffer.from(await res.arrayBuffer());
    if (data.length > maxBytes) throw new MediaProviderError('rejected', 'Media delivery exceeded the size limit');
    return { data, mimeType };
  }
}

export type CloudinaryClient = ReturnType<typeof createCloudinaryClient>;
