import { deliverySignature } from '@fitzen/backend-shared';

type StoredAsset = { bytes: Buffer; mimeType: string; resourceType: string; version: number; eager: string[]; type: string };
type Failure = number | 'network' | 'timeout' | null;

/**
 * In-memory stand-in for the Cloudinary REST and delivery APIs. Enforces
 * Basic auth on API calls and recomputes delivery signatures, so a client
 * that signs incorrectly fails here exactly as it would against Cloudinary.
 */
export function fakeCloudinary(options: { cloudName?: string; apiKey?: string; apiSecret?: string } = {}) {
  const config = {
    cloudName: options.cloudName ?? 'fitzen-test',
    apiKey: options.apiKey ?? '123456789012345',
    apiSecret: options.apiSecret ?? 'test-cloudinary-secret',
  };
  const assets = new Map<string, StoredAsset>();
  const calls: { action: string; publicId?: string; status: number }[] = [];
  const failures: { upload: Failure; destroy: Failure; deliver: Failure } = { upload: null, destroy: null, deliver: null };
  const expectedAuth = `Basic ${Buffer.from(`${config.apiKey}:${config.apiSecret}`).toString('base64')}`;
  let version = 1_700_000_000;

  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  function failWith(failure: Failure): Response | null {
    if (failure === null) return null;
    if (failure === 'network') throw new TypeError('fetch failed');
    if (failure === 'timeout') throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
    return json(failure, { error: { message: 'provider error detail that must not leak' } });
  }

  const formatOf = (mime: string) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4' })[mime] ?? 'bin';

  function signedUrl(resourceType: string, publicId: string, transformation: string, format: string) {
    const toSign = `${transformation}/${publicId}.${format}`;
    return `https://res.cloudinary.com/${config.cloudName}/${resourceType}/authenticated/${deliverySignature(toSign, config.apiSecret)}/${toSign}`;
  }

  async function api(url: URL, init: RequestInit | undefined): Promise<Response> {
    const parts = url.pathname.split('/').filter(Boolean);
    const [, cloud, resourceType, action] = parts;
    if (cloud !== config.cloudName) return json(404, {});
    if (new Headers(init?.headers).get('authorization') !== expectedAuth) {
      calls.push({ action: action ?? resourceType ?? 'unknown', status: 401 });
      return json(401, { error: { message: 'Invalid credentials' } });
    }
    if (resourceType === 'ping') return json(200, { status: 'ok' });

    if (action === 'upload') {
      const form = init!.body as FormData;
      const publicId = String(form.get('public_id'));
      const failed = failWith(failures.upload);
      if (failed) {
        calls.push({ action: 'upload', publicId, status: failed.status });
        return failed;
      }
      const file = form.get('file') as Blob;
      const bytes = Buffer.from(await file.arrayBuffer());
      const eager = String(form.get('eager') ?? '').split('|').filter(Boolean);
      if (form.get('type') !== 'authenticated') return json(400, {});
      if (assets.has(publicId) && form.get('overwrite') === 'false') return json(409, {});
      version += 1;
      const format = formatOf(file.type);
      assets.set(publicId, { bytes, mimeType: file.type, resourceType: resourceType!, version, eager, type: 'authenticated' });
      calls.push({ action: 'upload', publicId, status: 200 });
      return json(200, {
        public_id: publicId,
        version,
        format,
        resource_type: resourceType,
        type: 'authenticated',
        bytes: bytes.length,
        width: 64,
        height: 64,
        secure_url: `https://res.cloudinary.com/${config.cloudName}/${resourceType}/authenticated/v${version}/${publicId}.${format}`,
        eager: eager.map((t) => ({ transformation: t, secure_url: signedUrl(resourceType!, publicId, t, t.includes('f_jpg') ? 'jpg' : format) })),
      });
    }

    if (action === 'destroy') {
      const form = new URLSearchParams(String(init!.body));
      const publicId = form.get('public_id')!;
      const failed = failWith(failures.destroy);
      if (failed) {
        calls.push({ action: 'destroy', publicId, status: failed.status });
        return failed;
      }
      const existed = assets.delete(publicId);
      calls.push({ action: 'destroy', publicId, status: 200 });
      return json(200, { result: existed ? 'ok' : 'not found' });
    }
    return json(404, {});
  }

  function deliver(url: URL): Response {
    const failed = failWith(failures.deliver);
    if (failed) return failed;
    // /<cloud>/<resource>/authenticated/s--SIG--/<transformation>/<public id>.<format>
    const [cloud, resourceType, type, signature, ...rest] = url.pathname.split('/').filter(Boolean);
    const toSign = rest.join('/');
    if (cloud !== config.cloudName || type !== 'authenticated' || signature !== deliverySignature(toSign, config.apiSecret)) {
      calls.push({ action: 'deliver', status: 401 });
      return new Response(null, { status: 401, headers: { 'x-cld-error': 'Unauthenticated access' } });
    }
    for (const [publicId, asset] of assets) {
      if (asset.resourceType !== resourceType) continue;
      for (const t of asset.eager) {
        const format = t.includes('f_jpg') ? 'jpg' : formatOf(asset.mimeType);
        if (toSign === `${t}/${publicId}.${format}`) {
          calls.push({ action: 'deliver', publicId, status: 200 });
          return new Response(new Uint8Array(asset.bytes), { status: 200, headers: { 'content-type': format === 'jpg' ? 'image/jpeg' : asset.mimeType } });
        }
      }
    }
    // Authenticated assets cannot be transformed on the fly; only eager versions exist.
    calls.push({ action: 'deliver', status: 404 });
    return new Response(null, { status: 404 });
  }

  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    if (url.host === 'api.cloudinary.com') return api(url, init);
    if (url.host === 'res.cloudinary.com') return deliver(url);
    throw new TypeError(`unexpected host ${url.host}`);
  }) as typeof fetch;

  return {
    config,
    fetchImpl,
    assets,
    calls,
    failures,
    env: {
      MEDIA_STORAGE: 'cloudinary',
      CLOUDINARY_CLOUD_NAME: config.cloudName,
      CLOUDINARY_API_KEY: config.apiKey,
      CLOUDINARY_API_SECRET: config.apiSecret,
      CLOUDINARY_ROOT_FOLDER: 'fitzen-test',
    },
  };
}

export type FakeCloudinary = ReturnType<typeof fakeCloudinary>;
