import type { Logger } from '@fitzen/backend-shared';
import { ProviderError } from '../providers/types';
import type { GeneratedImage, ImageMimeType, ImageProvider, ImageRequest } from './types';

export type GeminiImageOptions = {
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  maxRetries: number;
  logger: Logger;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
};

type ImageBlock = { type?: string; data?: string; mime_type?: string };
type InteractionResponse = {
  model?: string;
  steps?: { type?: string; content?: ImageBlock[] }[];
  output_image?: ImageBlock;
};

/** Decoded images above this size are rejected (1K JPEGs are far smaller). */
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Maps an HTTP failure to a provider error. Response bodies are never logged or
 * rethrown; the message is only inspected for a zero quota ("limit: 0"), which
 * means the model is not available on the key's tier and retrying cannot help.
 */
export function classifyGeminiStatus(status: number, errorMessage = ''): ProviderError {
  if (status === 401 || status === 403) return new ProviderError('auth', 'Image provider rejected credentials', status);
  if (status === 429 && /limit:\s*0\b/.test(errorMessage)) {
    return new ProviderError('auth', 'Image model is not available on this API tier', status);
  }
  if (status === 429) return new ProviderError('rate_limited', 'Image provider rate limit reached', status);
  if (status === 408 || status === 504) return new ProviderError('timeout', 'Image provider timed out', status);
  if (status >= 500) return new ProviderError('unavailable', 'Image provider unavailable', status);
  return new ProviderError('bad_request', 'Image provider rejected the request', status);
}

/** Last image block of the model output, or null when the model returned none (for example a safety block). */
export function extractImage(payload: InteractionResponse): ImageBlock | null {
  const blocks = (payload.steps ?? [])
    .filter((step) => step.type === 'model_output')
    .flatMap((step) => step.content ?? [])
    .filter((block) => block.type === 'image' && typeof block.data === 'string' && block.data.length > 0);
  return blocks.at(-1) ?? (payload.output_image?.data ? payload.output_image : null);
}

/**
 * Gemini image generation through the Interactions API
 * (`POST /v1beta/interactions`, image-only `response_format`). Requests are
 * not stored server-side (`store: false`) and use minimal thinking for cost.
 */
export class GeminiImageProvider implements ImageProvider {
  readonly name = 'gemini' as const;
  readonly model: string;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly options: GeminiImageOptions) {
    this.model = options.model;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? defaultSleep;
  }

  async generate(request: ImageRequest): Promise<GeneratedImage> {
    let attempt = 0;
    for (;;) {
      try {
        return await this.once(request);
      } catch (err) {
        const error = err instanceof ProviderError ? err : new ProviderError('unavailable', 'Image provider request failed');
        const transient = error.kind === 'unavailable' || error.kind === 'timeout';
        if (!transient || attempt >= this.options.maxRetries) throw error;
        attempt += 1;
        const delay = Math.round(1_000 * 2 ** attempt * (0.5 + Math.random()));
        this.options.logger.warn(
          { requestId: request.requestId, kind: error.kind, status: error.status, attempt, delay },
          'image provider call failed; retrying',
        );
        await this.sleep(delay);
      }
    }
  }

  private async once(request: ImageRequest): Promise<GeneratedImage> {
    const body = {
      model: this.model,
      input: request.prompt,
      response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '1:1', image_size: '1K' },
      generation_config: { thinking_level: 'minimal' },
      store: false,
    };

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.options.baseUrl}/interactions`, {
        method: 'POST',
        headers: { 'x-goog-api-key': this.options.apiKey, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
    } catch (err) {
      const name = (err as Error).name;
      throw name === 'TimeoutError' || name === 'AbortError'
        ? new ProviderError('timeout', 'Image provider timed out')
        : new ProviderError('unavailable', 'Image provider unreachable');
    }
    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      throw classifyGeminiStatus(response.status, error.error?.message);
    }

    const payload = (await response.json().catch(() => ({}))) as InteractionResponse;
    const block = extractImage(payload);
    // No image usually means the request was declined; retrying the same prompt would not help.
    if (!block?.data) throw new ProviderError('bad_request', 'Image provider returned no image');
    const data = Buffer.from(block.data, 'base64');
    if (data.length === 0 || data.length > MAX_IMAGE_BYTES) {
      throw new ProviderError('invalid_output', 'Image provider returned an unusable image');
    }
    const mimeType: ImageMimeType = block.mime_type === 'image/png' ? 'image/png' : 'image/jpeg';
    return { data, mimeType, model: payload.model ?? this.model };
  }
}
