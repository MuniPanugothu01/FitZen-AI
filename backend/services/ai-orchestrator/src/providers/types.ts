export type AgentTask =
  | 'nutrition'
  | 'workout'
  | 'food_estimate'
  | 'food_suggest'
  | 'help_route'
  | 'help_support'
  | 'help_nutrition'
  | 'help_workout';

export type StructuredRequest = {
  task: AgentTask;
  system: string;
  /** Agent input; serialized into the user message. Contains no identifiers. */
  input: Record<string, unknown>;
  schemaName: string;
  /** JSON Schema for strict structured output. */
  jsonSchema: Record<string, unknown>;
  maxTokens: number;
  requestId: string;
};

export type TokenUsage = { inputTokens: number; outputTokens: number };

export type StructuredResult = {
  /** Parsed JSON from the model; still unvalidated. */
  json: unknown;
  usage: TokenUsage;
  model: string;
};

export type ProviderName = 'groq' | 'mock';

/** Adapter for one LLM vendor. Credentials stay inside the adapter. */
export interface LlmProvider {
  readonly name: ProviderName;
  readonly model: string;
  generateStructured(request: StructuredRequest): Promise<StructuredResult>;
}

export type ProviderErrorKind =
  | 'auth'
  | 'rate_limited'
  | 'bad_request'
  | 'invalid_output'
  | 'timeout'
  | 'unavailable'
  | 'budget_exceeded';

const RETRYABLE: ReadonlySet<ProviderErrorKind> = new Set(['rate_limited', 'invalid_output', 'timeout', 'unavailable']);

export class ProviderError extends Error {
  readonly retryable: boolean;

  constructor(
    readonly kind: ProviderErrorKind,
    message: string,
    readonly status?: number,
    /** Provider-suggested wait before retrying (from `retry-after`), when given. */
    readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = 'ProviderError';
    this.retryable = RETRYABLE.has(kind);
  }
}
