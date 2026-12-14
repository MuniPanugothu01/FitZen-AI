import { createCacheFromEnv, type Logger } from '@fitzen/backend-shared';
import type { AiConfig } from '../config';
import { traceTool } from '../telemetry';
import { GeminiImageProvider } from './gemini';
import { MockImageProvider } from './mock';
import { TavilyImageProvider } from './tavily';
import type { ImageProvider } from './types';

export * from './types';
export { GeminiImageProvider, MockImageProvider, TavilyImageProvider };

/** Emits `tool.execution.*` around each image call (provider name and outcome only, never the query). */
export function withToolTelemetry(provider: ImageProvider, logger: Logger): ImageProvider {
  return {
    name: provider.name,
    model: provider.model,
    generate: (request) => traceTool(logger, `image.${provider.name}`, () => provider.generate(request)),
  };
}

/** Returns null when meal images are off. Live providers need a key and AI_LIVE_CALLS_ENABLED (enforced by config). */
export function createImageProvider(config: AiConfig, logger: Logger): ImageProvider | null {
  const provider = buildImageProvider(config, logger);
  return provider ? withToolTelemetry(provider, logger) : null;
}

function buildImageProvider(config: AiConfig, logger: Logger): ImageProvider | null {
  switch (config.AI_IMAGE_PROVIDER) {
    case 'none':
      return null;
    case 'mock':
      return new MockImageProvider();
    case 'tavily':
      return new TavilyImageProvider({
        apiKey: config.TAVILY_API_KEY!,
        baseUrl: config.TAVILY_BASE_URL,
        timeoutMs: config.AI_IMAGE_TIMEOUT_MS,
        maxRetries: config.AI_PROVIDER_MAX_RETRIES,
        includeDomains: config.TAVILY_IMAGE_DOMAINS,
        cache: createCacheFromEnv(config, 'fitzen:ai', logger),
        logger,
      });
    case 'gemini':
      return new GeminiImageProvider({
        apiKey: config.GEMINI_API_KEY!,
        baseUrl: config.GEMINI_BASE_URL,
        model: config.GEMINI_IMAGE_MODEL,
        timeoutMs: config.AI_IMAGE_TIMEOUT_MS,
        maxRetries: config.AI_PROVIDER_MAX_RETRIES,
        logger,
      });
  }
}
