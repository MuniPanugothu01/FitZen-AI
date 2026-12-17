import { describe, expect, it } from 'vitest';
import { GroqProvider, classifyGroqStatus } from '../src/providers/groq';
import { ProviderError } from '../src/providers/types';
import { createProvider } from '../src/providers';
import { loadConfig } from '../src/config';
import { captureLogger } from '../../../test-support/helpers';

const KEY = 'gsk_test_not_a_real_key_0123456789';
const request = {
  task: 'nutrition' as const,
  system: 'system prompt',
  input: { diet: 'vegan' },
  schemaName: 'nutrition_day_plan',
  jsonSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  maxTokens: 900,
  requestId: 'req-test-0001',
};

type Call = { url: string; init: RequestInit };
function fakeFetch(responses: (Response | Error)[]) {
  const calls: Call[] = [];
  const impl = (async (url: string | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const next = responses.shift();
    if (!next) throw new Error('no more responses');
    if (next instanceof Error) throw next;
    return next;
  }) as typeof fetch;
  return { impl, calls };
}
const ok = (content: string, extra: Record<string, unknown> = {}) =>
  new Response(
    JSON.stringify({
      model: 'openai/gpt-oss-20b',
      choices: [{ message: { content }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 321, completion_tokens: 123 },
      ...extra,
    }),
    { status: 200 },
  );
const status = (code: number, body: unknown = { error: { message: 'secret detail', code: 'x' } }) =>
  new Response(JSON.stringify(body), { status: code });

function provider(responses: (Response | Error)[], maxRetries = 1) {
  const logs = captureLogger('groq-test');
  const fetcher = fakeFetch(responses);
  const p = new GroqProvider({
    apiKey: KEY,
    baseUrl: 'https://api.groq.example/openai/v1',
    model: 'openai/gpt-oss-20b',
    timeoutMs: 5_000,
    maxRetries,
    logger: logs.logger,
    fetchImpl: fetcher.impl,
    sleep: async () => {},
  });
  return { p, calls: fetcher.calls, logs };
}

describe('Groq provider adapter (no network)', () => {
  it('sends a strict json_schema request without reasoning text and returns usage', async () => {
    const { p, calls } = provider([ok('{"a":1}')]);
    const result = await p.generateStructured(request);
    expect(result).toEqual({ json: { a: 1 }, model: 'openai/gpt-oss-20b', usage: { inputTokens: 321, outputTokens: 123 } });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('https://api.groq.example/openai/v1/chat/completions');
    const headers = calls[0]!.init.headers as Record<string, string>;
    expect(headers.authorization).toBe(`Bearer ${KEY}`);
    const body = JSON.parse(String(calls[0]!.init.body));
    expect(body).toMatchObject({
      model: 'openai/gpt-oss-20b',
      response_format: { type: 'json_schema', json_schema: { name: 'nutrition_day_plan', strict: true, schema: request.jsonSchema } },
      reasoning_effort: 'low',
      include_reasoning: false,
      max_completion_tokens: 900,
    });
    expect(body).not.toHaveProperty('reasoning_format');
    expect(body.messages).toEqual([
      { role: 'system', content: 'system prompt' },
      { role: 'user', content: '{"diet":"vegan"}' },
    ]);
  });

  it('classifies HTTP failures', () => {
    expect(classifyGroqStatus(401).kind).toBe('auth');
    expect(classifyGroqStatus(429).kind).toBe('rate_limited');
    expect(classifyGroqStatus(400, 'json_validate_failed').kind).toBe('invalid_output');
    expect(classifyGroqStatus(400).kind).toBe('bad_request');
    expect(classifyGroqStatus(503).kind).toBe('unavailable');
    expect(classifyGroqStatus(429).retryable).toBe(true);
    expect(classifyGroqStatus(401).retryable).toBe(false);
  });

  it('retries transient 5xx, network errors and short 429 waits in-call, but not other 429s or 4xx', async () => {
    const flaky = provider([status(503), ok('{"ok":true}')]);
    await expect(flaky.p.generateStructured(request)).resolves.toMatchObject({ json: { ok: true } });
    expect(flaky.calls).toHaveLength(2);

    const network = provider([new TypeError('fetch failed'), new TypeError('fetch failed')]);
    await expect(network.p.generateStructured(request)).rejects.toMatchObject({ kind: 'unavailable' });
    expect(network.calls).toHaveLength(2);

    const limited = provider([status(429)]);
    await expect(limited.p.generateStructured(request)).rejects.toMatchObject({ kind: 'rate_limited' });
    expect(limited.calls).toHaveLength(1);

    const waitable = provider([new Response('{}', { status: 429, headers: { 'retry-after': '3' } }), ok('{"ok":true}')]);
    await expect(waitable.p.generateStructured(request)).resolves.toMatchObject({ json: { ok: true } });
    expect(waitable.calls).toHaveLength(2);
    const tooLong = provider([new Response('{}', { status: 429, headers: { 'retry-after': '120' } })]);
    await expect(tooLong.p.generateStructured(request)).rejects.toMatchObject({ kind: 'rate_limited', retryAfterMs: 120_000 });
    expect(tooLong.calls).toHaveLength(1);

    const auth = provider([status(401)]);
    await expect(auth.p.generateStructured(request)).rejects.toMatchObject({ kind: 'auth', retryable: false });
    expect(auth.calls).toHaveLength(1);
  });

  it('maps timeouts, truncation and invalid JSON to retryable errors', async () => {
    const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' });
    await expect(provider([timeout], 0).p.generateStructured(request)).rejects.toMatchObject({ kind: 'timeout', retryable: true });
    const truncated = ok('{"a":', { choices: [{ message: { content: '{"a":' }, finish_reason: 'length' }] });
    await expect(provider([truncated]).p.generateStructured(request)).rejects.toMatchObject({ kind: 'invalid_output' });
    await expect(provider([ok('not json')]).p.generateStructured(request)).rejects.toMatchObject({ kind: 'invalid_output' });
  });

  it('never logs or rethrows the API key or provider error bodies', async () => {
    const { p, logs } = provider([status(503), status(500)]);
    const err = await p.generateStructured(request).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(String((err as Error).message)).not.toContain('secret detail');
    expect(logs.text()).not.toContain(KEY);
    expect(logs.text()).not.toContain('secret detail');
  });
});

describe('provider configuration gates', () => {
  const base = {
    NODE_ENV: 'test',
    AI_MONGO_URI: 'mongodb://127.0.0.1:27017',
    UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: 'test-upstash-token',
    INTERNAL_AUTH_SECRET: 'a'.repeat(40),
    AI_CONTEXT_SECRET: 'b'.repeat(40),
  };

  it('defaults to the mock provider and never calls a paid API by default', () => {
    const config = loadConfig(base as NodeJS.ProcessEnv);
    expect(config.AI_PROVIDER).toBe('mock');
    expect(config.AI_LIVE_CALLS_ENABLED).toBe(false);
    expect(createProvider(config, captureLogger('x').logger)?.name).toBe('mock');
  });

  it('refuses groq without a key and explicit live-call authorization', () => {
    expect(() => loadConfig({ ...base, AI_PROVIDER: 'groq' } as NodeJS.ProcessEnv)).toThrow(/GROQ_API_KEY/);
    expect(() => loadConfig({ ...base, AI_PROVIDER: 'groq', GROQ_API_KEY: KEY } as NodeJS.ProcessEnv)).toThrow(/AI_LIVE_CALLS_ENABLED/);
    const config = loadConfig({ ...base, AI_PROVIDER: 'groq', GROQ_API_KEY: KEY, AI_LIVE_CALLS_ENABLED: 'true' } as NodeJS.ProcessEnv);
    expect(createProvider(config, captureLogger('x').logger)?.name).toBe('groq');
  });

  it('ignores an unused or blank key when groq is not selected', () => {
    expect(loadConfig({ ...base, GROQ_API_KEY: '' } as NodeJS.ProcessEnv).GROQ_API_KEY).toBeUndefined();
    expect(loadConfig({ ...base, GROQ_API_KEY: 'short' } as NodeJS.ProcessEnv).AI_PROVIDER).toBe('mock');
    expect(() => loadConfig({ ...base, AI_PROVIDER: 'groq', GROQ_API_KEY: 'short', AI_LIVE_CALLS_ENABLED: 'true' } as NodeJS.ProcessEnv)).toThrow(
      /GROQ_API_KEY/,
    );
  });

  it('refuses mock in production, a shared context secret, and returns null when disabled', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production' } as NodeJS.ProcessEnv)).toThrow(
      /mock is not allowed/,
    );
    expect(() => loadConfig({ ...base, AI_CONTEXT_SECRET: base.INTERNAL_AUTH_SECRET } as NodeJS.ProcessEnv)).toThrow(/Must differ/);
    expect(createProvider(loadConfig({ ...base, AI_PROVIDER: 'disabled' } as NodeJS.ProcessEnv), captureLogger('x').logger)).toBeNull();
  });

  it('config errors never echo the key', () => {
    try {
      loadConfig({ ...base, AI_PROVIDER: 'groq', GROQ_API_KEY: KEY } as NodeJS.ProcessEnv);
    } catch (err) {
      expect((err as Error).message).not.toContain(KEY);
    }
  });
});
