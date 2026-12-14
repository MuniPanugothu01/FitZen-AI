import type { Logger } from '@fitzen/backend-shared';
import type { AiConfig } from '../config';
import { GroqProvider } from './groq';
import { MockProvider } from './mock';
import type { LlmProvider } from './types';

export * from './types';
export { GroqProvider, MockProvider };

/** Returns null when plans are disabled. Groq needs a key and AI_LIVE_CALLS_ENABLED (enforced by config). */
export function createProvider(config: AiConfig, logger: Logger): LlmProvider | null {
  switch (config.AI_PROVIDER) {
    case 'disabled':
      return null;
    case 'mock':
      return new MockProvider();
    case 'groq':
      return new GroqProvider({
        apiKey: config.GROQ_API_KEY!,
        baseUrl: config.GROQ_BASE_URL,
        model: config.GROQ_MODEL,
        timeoutMs: config.AI_REQUEST_TIMEOUT_MS,
        maxRetries: config.AI_PROVIDER_MAX_RETRIES,
        logger,
      });
  }
}
