import type { Logger } from '@fitzen/backend-shared';
import { ProviderError, type LlmProvider, type StructuredRequest, type StructuredResult } from './types';

export type GroqOptions = {
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  maxRetries: number;
  logger: Logger;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
};

type GroqResponse = {
  model?: string;
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  error?: { code?: string; type?: string };
};

const MAX_RATE_WAIT_MS = 10_000;
const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Maps an HTTP failure to a provider error. Response bodies are never logged or rethrown. */
export function classifyGroqStatus(status: number, code?: string): ProviderError {
  if (status === 401 || status === 403) return new ProviderError('auth', 'Provider rejected credentials', status);
  if (status === 429) return new ProviderError('rate_limited', 'Provider rate limit reached', status);
  if (status === 400 && code === 'json_validate_failed') {
    return new ProviderError('invalid_output', 'Provider output did not match the schema', status);
  }
  if (status === 408) return new ProviderError('timeout', 'Provider timed out', status);
  if (status >= 500) return new ProviderError('unavailable', 'Provider unavailable', status);
  return new ProviderError('bad_request', 'Provider rejected the request', status);
}

/**
 * Groq chat completions (OpenAI-compatible) with strict JSON-schema output.
 * Reasoning text is excluded from the response to save tokens.
 */
export class GroqProvider implements LlmProvider {
  readonly name = 'groq' as const;
  readonly model: string;
  private readonly fetchImpl: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly options: GroqOptions) {
    this.model = options.model;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.sleep = options.sleep ?? defaultSleep;
  }

  async generateStructured(request: StructuredRequest): Promise<StructuredResult> {
    const { logger } = this.options;
    const meta = { provider: this.name, model: this.model, task: request.task };
    const started = Date.now();
    logger.debug({ event: 'llm.request.started', ...meta, maxTokens: request.maxTokens }, 'llm request started');
    let attempt = 0;
    for (;;) {
      try {
        const result = await this.once(request);
        logger.info(
          {
            event: 'llm.request.completed',
            ...meta,
            model: result.model,
            status: 'success',
            retryCount: attempt,
            inputTokens: result.usage.inputTokens,
            outputTokens: result.usage.outputTokens,
            durationMs: Date.now() - started,
          },
          'llm request completed',
        );
        return result;
      } catch (err) {
        const error = err instanceof ProviderError ? err : new ProviderError('unavailable', 'Provider request failed');
        if (error.kind === 'rate_limited') {
          logger.warn({ event: 'llm.rate_limit', ...meta, httpStatus: error.status, retryAfterMs: error.retryAfterMs }, 'llm rate limited');
        }
        const transient = error.kind === 'unavailable' || error.kind === 'timeout';
        // The token-per-minute window resets within seconds; a short suggested wait is cheaper than failing the user.
        const shortWait = error.kind === 'rate_limited' && error.retryAfterMs !== undefined && error.retryAfterMs <= MAX_RATE_WAIT_MS;
        if ((!transient && !shortWait) || attempt >= this.options.maxRetries) {
          logger.warn(
            {
              event: error.kind === 'timeout' ? 'llm.request.timeout' : 'llm.request.failed',
              ...meta,
              status: 'failure',
              errorCategory: error.kind,
              httpStatus: error.status,
              retryCount: attempt,
              durationMs: Date.now() - started,
            },
            'llm request failed',
          );
          throw error;
        }
        attempt += 1;
        const delay = shortWait ? error.retryAfterMs! + 250 : Math.round(500 * 2 ** attempt * (0.5 + Math.random()));
        logger.warn(
          { event: 'llm.retry', ...meta, errorCategory: error.kind, httpStatus: error.status, attempt, delayMs: delay },
          'provider call failed; retrying',
        );
        await this.sleep(delay);
      }
    }
  }

  private async once(request: StructuredRequest): Promise<StructuredResult> {
    const body = {
      model: this.model,
      messages: [
        { role: 'system', content: request.system },
        { role: 'user', content: JSON.stringify(request.input) },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: request.schemaName, strict: true, schema: request.jsonSchema },
      },
      reasoning_effort: 'low',
      include_reasoning: false,
      temperature: 0.4,
      max_completion_tokens: request.maxTokens,
    };

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.options.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.options.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
    } catch (err) {
      const name = (err as Error).name;
      throw name === 'TimeoutError' || name === 'AbortError'
        ? new ProviderError('timeout', 'Provider timed out')
        : new ProviderError('unavailable', 'Provider unreachable');
    }

    const payload = (await response.json().catch(() => ({}))) as GroqResponse;
    if (!response.ok) {
      const error = classifyGroqStatus(response.status, payload.error?.code);
      const retryAfter = Number(response.headers.get('retry-after'));
      if (error.kind === 'rate_limited' && Number.isFinite(retryAfter) && retryAfter > 0) {
        throw new ProviderError(error.kind, error.message, error.status, retryAfter * 1000);
      }
      throw error;
    }

    const choice = payload.choices?.[0];
    if (choice?.finish_reason === 'length') {
      throw new ProviderError('invalid_output', 'Provider output was truncated');
    }
    let json: unknown;
    try {
      json = JSON.parse(choice?.message?.content ?? '');
    } catch {
      throw new ProviderError('invalid_output', 'Provider returned invalid JSON');
    }
    return {
      json,
      model: payload.model ?? this.model,
      usage: {
        inputTokens: payload.usage?.prompt_tokens ?? 0,
        outputTokens: payload.usage?.completion_tokens ?? 0,
      },
    };
  }
}
