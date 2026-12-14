import { createHash } from 'node:crypto';
import { lookup as dnsLookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { NO_CACHE, hasImageSignature, type Cache, type Logger } from '@fitzen/backend-shared';
import { ProviderError } from '../providers/types';
import type { GeneratedImage, ImageMimeType, ImageProvider, ImageRequest } from './types';

export type LookupFn = (hostname: string) => Promise<{ address: string }[]>;

export type TavilyImageOptions = {
  apiKey: string;
  baseUrl: string;
  timeoutMs: number;
  maxRetries: number;
  /** Empty = whole web. Otherwise only images from these sites (for example licence-friendly stock sites). */
  includeDomains: string[];
  logger: Logger;
  /** Remembers which photo URL worked for a dish, so repeat meals skip the search. */
  cache?: Cache;
  fetchImpl?: typeof fetch;
  lookup?: LookupFn;
  sleep?: (ms: number) => Promise<void>;
};

/** Larger photos are skipped for the next result: they are shown as small cards over mobile data. */
const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
const MAX_CANDIDATES = 6;
const MAX_REDIRECTS = 3;
const DOWNLOAD_TIMEOUT_MS = 10_000;
const PHOTO_CACHE_TTL_S = 30 * 24 * 60 * 60;
const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const defaultLookup: LookupFn = (hostname) => dnsLookup(hostname, { all: true });

const PRIVATE = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3],
] as const) PRIVATE.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [['::', 127], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]] as const) {
  PRIVATE.addSubnet(net, prefix, 'ipv6');
}

export function isPublicAddress(address: string): boolean {
  // IPv4-mapped IPv6 (::ffff:a.b.c.d) is judged by its IPv4 part.
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
  const target = mapped ?? address;
  const family = isIP(target);
  if (family === 0) return false;
  return !PRIVATE.check(target, family === 4 ? 'ipv4' : 'ipv6');
}

export function classifyTavilyStatus(status: number): ProviderError {
  if (status === 401 || status === 403) return new ProviderError('auth', 'Image search rejected credentials', status);
  // 432/433: plan or pay-as-you-go credit limit reached; retrying cannot help today.
  if (status === 432 || status === 433) return new ProviderError('budget_exceeded', 'Image search credits used up', status);
  if (status === 429) return new ProviderError('rate_limited', 'Image search rate limit reached', status);
  if (status === 408 || status === 504) return new ProviderError('timeout', 'Image search timed out', status);
  if (status >= 500) return new ProviderError('unavailable', 'Image search unavailable', status);
  return new ProviderError('bad_request', 'Image search rejected the request', status);
}

function sniffMimeType(data: Buffer): ImageMimeType | null {
  if (hasImageSignature(data, 'image/jpeg')) return 'image/jpeg';
  if (hasImageSignature(data, 'image/png')) return 'image/png';
  return null;
}

/**
 * Meal photos from web image search (Tavily `POST /search` with
 * `include_images`). The query is built from meal text only. Candidate photos
 * are downloaded here, never by the app: public HTTPS hosts only (checked on
 * every redirect), size-capped, and kept only if the bytes are a real JPEG/PNG.
 */
export class TavilyImageProvider implements ImageProvider {
  readonly name = 'tavily' as const;
  readonly model = 'tavily-image-search';
  private readonly fetchImpl: typeof fetch;
  private readonly lookup: LookupFn;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly cache: Cache;

  constructor(private readonly options: TavilyImageOptions) {
    this.cache = options.cache ?? NO_CACHE;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.lookup = options.lookup ?? defaultLookup;
    this.sleep = options.sleep ?? defaultSleep;
  }

  async generate(request: ImageRequest): Promise<GeneratedImage> {
    const cacheKey = `meal-photo:v1:${createHash('sha256')
      .update(`${request.query.toLowerCase()}|${this.options.includeDomains.join(',')}`)
      .digest('hex')}`;
    const cachedUrl = await this.cache.get<string>(cacheKey);
    if (cachedUrl) {
      const image = await this.download(cachedUrl).catch(() => null);
      if (image) return { ...image, model: this.model };
    }

    const urls = await this.searchWithRetry(request);
    for (const url of urls.slice(0, MAX_CANDIDATES)) {
      if (url === cachedUrl) continue;
      const image = await this.download(url).catch(() => null);
      if (image) {
        await this.cache.set(cacheKey, url, PHOTO_CACHE_TTL_S);
        return { ...image, model: this.model };
      }
    }
    throw new ProviderError('bad_request', 'Image search found no usable photo');
  }

  private async searchWithRetry(request: ImageRequest): Promise<string[]> {
    let attempt = 0;
    for (;;) {
      try {
        return await this.search(request.query);
      } catch (err) {
        const error = err instanceof ProviderError ? err : new ProviderError('unavailable', 'Image search failed');
        const transient = error.kind === 'unavailable' || error.kind === 'timeout';
        if (!transient || attempt >= this.options.maxRetries) throw error;
        attempt += 1;
        const delay = Math.round(1_000 * 2 ** attempt * (0.5 + Math.random()));
        this.options.logger.warn(
          { requestId: request.requestId, kind: error.kind, status: error.status, attempt, delay },
          'image search failed; retrying',
        );
        await this.sleep(delay);
      }
    }
  }

  private async search(query: string): Promise<string[]> {
    const body = {
      query,
      search_depth: 'basic',
      max_results: 5,
      include_images: true,
      include_answer: false,
      include_raw_content: false,
      safe_search: true,
      ...(this.options.includeDomains.length ? { include_domains: this.options.includeDomains } : {}),
    };
    let response: Response;
    try {
      response = await this.fetchImpl(`${this.options.baseUrl}/search`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.options.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
    } catch (err) {
      const name = (err as Error).name;
      throw name === 'TimeoutError' || name === 'AbortError'
        ? new ProviderError('timeout', 'Image search timed out')
        : new ProviderError('unavailable', 'Image search unreachable');
    }
    if (!response.ok) throw classifyTavilyStatus(response.status);
    const payload = (await response.json().catch(() => ({}))) as { images?: unknown[] };
    return (payload.images ?? [])
      .map((item) => (typeof item === 'string' ? item : (item as { url?: unknown } | null)?.url))
      .filter((url): url is string => typeof url === 'string');
  }

  private async assertPublicHttps(raw: string): Promise<URL> {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('unsafe url');
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const addresses = isIP(host) ? [{ address: host }] : await this.lookup(host);
    if (addresses.length === 0 || !addresses.every((a) => isPublicAddress(a.address))) throw new Error('unsafe host');
    return url;
  }

  private async download(raw: string): Promise<{ data: Buffer; mimeType: ImageMimeType } | null> {
    let url = await this.assertPublicHttps(raw);
    const signal = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS);
    for (let hop = 0; ; hop += 1) {
      const response = await this.fetchImpl(url, {
        redirect: 'manual',
        signal,
        headers: { accept: 'image/jpeg,image/png;q=0.9', 'user-agent': 'FitZen/1.0 (meal photos)' },
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || hop >= MAX_REDIRECTS) return null;
        url = await this.assertPublicHttps(new URL(location, url).toString());
        continue;
      }
      if (!response.ok || !response.body) return null;
      if (Number(response.headers.get('content-length') ?? 0) > MAX_IMAGE_BYTES) {
        await response.body.cancel();
        return null;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_IMAGE_BYTES) {
          await reader.cancel();
          return null;
        }
        chunks.push(Buffer.from(value));
      }
      const data = Buffer.concat(chunks);
      const mimeType = sniffMimeType(data);
      return mimeType ? { data, mimeType } : null;
    }
  }
}
