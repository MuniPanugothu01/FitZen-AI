import { describe, expect, it, vi } from 'vitest';
import { Writable } from 'node:stream';
import { CreateLogStreamCommand, PutLogEventsCommand } from '@aws-sdk/client-cloudwatch-logs';
import {
  CloudWatchLogShipper,
  createLogger,
  createServiceLogger,
  formatTraceparent,
  jobContext,
  newSpanId,
  newTraceId,
  parseTraceparent,
  runWithContext,
  sanitizeLogText,
  traceHeaders,
  type LogsSender,
  type TraceContext,
} from '../src';

function capture(service = 'test-service') {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _e, cb) {
      lines.push(chunk.toString());
      cb();
    },
  });
  const logger = createLogger(service, 'trace', stream, { environment: 'test' });
  return { logger, lines, records: () => lines.map((l) => JSON.parse(l) as Record<string, unknown>) };
}

const ctx = (requestId: string): TraceContext => ({ requestId, correlationId: requestId, traceId: newTraceId(), spanId: newSpanId() });

describe('structured logging', () => {
  it('writes JSON with the standard fields', () => {
    const { logger, records } = capture();
    logger.info({ event: 'test.event', durationMs: 12, status: 'success' }, 'hello');
    expect(records()[0]).toMatchObject({
      level: 'info',
      service: 'test-service',
      environment: 'test',
      event: 'test.event',
      operation: 'test.event',
      durationMs: 12,
      status: 'success',
      message: 'hello',
    });
    expect(Date.parse(String(records()[0]!.timestamp))).not.toBeNaN();
  });

  it('redacts secrets, tokens, prompts and personal data by key at any depth', () => {
    const { logger, lines } = capture();
    logger.info({
      password: 'hunter2-password',
      accessToken: 'access-token-value',
      refreshToken: 'refresh-token-value',
      authorization: 'Bearer abc.def.ghi',
      apiKey: 'api-key-value',
      headers: { cookie: 'session=cookie-value', authorization: 'Basic dXNlcjpwYXNz' },
      nested: { secret: 'nested-secret', deeper: { otp: '123456', email: 'person@example.com' } },
      prompt: 'private user prompt text',
      system: 'system prompt text',
      messages: [{ role: 'user', content: 'private conversation' }],
      completion: 'private model output',
      toolArgs: { q: 'tool argument' },
      toolResult: { r: 'tool output' },
      AWS_SECRET_ACCESS_KEY: 'aws-secret-value',
    });
    const text = lines.join('');
    for (const leaked of [
      'hunter2-password',
      'access-token-value',
      'refresh-token-value',
      'abc.def.ghi',
      'api-key-value',
      'cookie-value',
      'dXNlcjpwYXNz',
      'nested-secret',
      '123456',
      'person@example.com',
      'private user prompt text',
      'system prompt text',
      'private conversation',
      'private model output',
      'tool argument',
      'tool output',
      'aws-secret-value',
    ]) {
      expect(text, leaked).not.toContain(leaked);
    }
  });

  it('scrubs credentials that appear inside free text', () => {
    const { logger, lines } = capture();
    logger.error(
      { errMessage: 'connect mongodb://admin:s3cr3t@db.example.com failed; key AKIAABCDEFGHIJKLMNOP; Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig' },
      'failed for person@example.com with gsk_abcdefghijklmnopqrstuvwxyz',
    );
    const text = lines.join('');
    expect(text).not.toContain('s3cr3t');
    expect(text).not.toContain('AKIAABCDEFGHIJKLMNOP');
    expect(text).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(text).not.toContain('person@example.com');
    expect(text).not.toContain('gsk_abcdefghijklmnopqrstuvwxyz');
  });

  it('neutralises log injection in untrusted strings', () => {
    expect(sanitizeLogText('ok\n{"level":"fatal","msg":"forged"}\r\x1b[31m')).not.toMatch(/[\r\n\x1b]/);
    expect(sanitizeLogText('x'.repeat(5000)).length).toBeLessThan(2100);
  });

  it('redacts Cloudinary delivery URLs and signed path fragments', () => {
    const { logger, lines } = capture();
    logger.info({
      secureUrl: 'https://res.cloudinary.com/demo/image/authenticated/s--abcd1234--/photo.jpg',
      note: 'open https://res.cloudinary.com/demo/image/authenticated/s--abcd1234--/meal.jpg',
    });
    const text = lines.join('');
    expect(text).not.toContain('res.cloudinary.com');
    expect(text).not.toContain('s--abcd1234--');
  });
});

describe('trace context', () => {
  it('parses only valid, non-zero traceparent headers', () => {
    const traceId = newTraceId();
    const spanId = newSpanId();
    expect(parseTraceparent(formatTraceparent(traceId, spanId))).toEqual({ traceId, parentSpanId: spanId });
    for (const bad of [undefined, '', 'garbage', `00-${'0'.repeat(32)}-${spanId}-01`, `00-${traceId}-${'0'.repeat(16)}-01`, `00-${traceId}-${spanId}`]) {
      expect(parseTraceparent(bad)).toBeNull();
    }
  });

  it('tags log lines with the current request and keeps concurrent requests apart', async () => {
    const { logger, records } = capture();
    const a = ctx('req-a');
    const b = ctx('req-b');
    await Promise.all([
      runWithContext(a, async () => {
        await new Promise((r) => setTimeout(r, 5));
        logger.info({ event: 'a' }, 'a');
      }),
      runWithContext(b, async () => {
        logger.info({ event: 'b' }, 'b');
      }),
    ]);
    const byEvent = Object.fromEntries(records().map((r) => [r.event, r]));
    expect(byEvent.a).toMatchObject({ requestId: 'req-a', traceId: a.traceId });
    expect(byEvent.b).toMatchObject({ requestId: 'req-b', traceId: b.traceId });
  });

  it('forwards the trace (never identity) to downstream services', () => {
    expect(traceHeaders()).toEqual({});
    const c = { ...ctx('req-c'), userId: 'user-1', sessionId: 'session-1' };
    const headers = runWithContext(c, () => traceHeaders());
    expect(headers).toEqual({ traceparent: formatTraceparent(c.traceId, c.spanId) });
    expect(JSON.stringify(headers)).not.toContain('user-1');
  });

  it('gives queue jobs their own context that carries the request correlation id', () => {
    const job = jobContext('job-1', 'corr-1', 'user-1');
    expect(job).toMatchObject({ requestId: 'job-1', correlationId: 'corr-1', jobId: 'job-1', userId: 'user-1' });
  });
});

type Sent = { name: string; input: Record<string, unknown> };
function fakeLogs(behaviour: (cmd: CreateLogStreamCommand | PutLogEventsCommand, sent: Sent[]) => unknown = () => ({})) {
  const sent: Sent[] = [];
  const client: LogsSender = {
    async send(cmd) {
      const entry = { name: cmd.constructor.name, input: cmd.input as unknown as Record<string, unknown> };
      sent.push(entry);
      const result = behaviour(cmd, sent);
      if (result instanceof Error) throw result;
      return result;
    },
  };
  return { client, sent, puts: () => sent.filter((s) => s.name === 'PutLogEventsCommand') };
}
const awsError = (name: string, status?: number) => Object.assign(new Error(`${name} detail`), { name, $metadata: { httpStatusCode: status } });

function shipper(client: LogsSender, extra: Partial<ConstructorParameters<typeof CloudWatchLogShipper>[0]> = {}) {
  const diagnostics: { event: string; fields: Record<string, unknown> }[] = [];
  const s = new CloudWatchLogShipper({
    client,
    logGroupName: '/fitzen/test',
    logStreamName: 'svc/2026-12-11/host-1',
    flushIntervalMs: 60_000,
    sleep: async () => {},
    random: () => 0.5,
    diagnostic: (event, fields) => diagnostics.push({ event, fields }),
    ...extra,
  });
  return { s, diagnostics };
}

describe('CloudWatch shipper', () => {
  it('creates its stream once and sends queued lines in order', async () => {
    const logs = fakeLogs();
    const { s } = shipper(logs.client);
    s.write('{"a":1}\n');
    s.write('{"a":2}\n');
    await s.flush();
    s.write('{"a":3}\n');
    await s.close();
    expect(logs.sent.filter((c) => c.name === 'CreateLogStreamCommand')).toHaveLength(1);
    const events = logs.puts().flatMap((p) => p.input.logEvents as { message: string; timestamp: number }[]);
    expect(events.map((e) => e.message)).toEqual(['{"a":1}', '{"a":2}', '{"a":3}']);
    expect(s.stats()).toMatchObject({ sent: 3, dropped: 0, state: 'closed' });
  });

  it('accepts an existing stream', async () => {
    const logs = fakeLogs((cmd) => (cmd instanceof CreateLogStreamCommand ? awsError('ResourceAlreadyExistsException', 400) : {}));
    const { s } = shipper(logs.client);
    s.write('x');
    await s.flush();
    expect(s.stats().sent).toBe(1);
  });

  it('retries throttling with bounded, jittered backoff', async () => {
    let failures = 2;
    const delays: number[] = [];
    const logs = fakeLogs((cmd) => (cmd instanceof PutLogEventsCommand && failures-- > 0 ? awsError('ThrottlingException', 400) : {}));
    const { s } = shipper(logs.client, { sleep: async (ms) => void delays.push(ms), baseDelayMs: 100, maxDelayMs: 1000 });
    s.write('x');
    await s.flush();
    expect(s.stats()).toMatchObject({ sent: 1, retries: 2 });
    expect(delays).toEqual([100, 200]);
  });

  it('gives up after maxAttempts and counts the batch as dropped', async () => {
    const logs = fakeLogs((cmd) => (cmd instanceof PutLogEventsCommand ? awsError('ServiceUnavailableException', 503) : {}));
    const { s, diagnostics } = shipper(logs.client, { maxAttempts: 3 });
    s.write('x');
    await s.flush();
    expect(logs.puts()).toHaveLength(3);
    expect(s.stats()).toMatchObject({ sent: 0, dropped: 1, failedBatches: 1 });
    expect(diagnostics.map((d) => d.event)).toContain('logging.batch_failed');
    expect(JSON.stringify(diagnostics)).not.toContain('detail');
  });

  it('disables itself (stdout keeps everything) when the log group is missing or access is denied', async () => {
    for (const name of ['ResourceNotFoundException', 'AccessDeniedException']) {
      const logs = fakeLogs((cmd) => (cmd instanceof CreateLogStreamCommand ? awsError(name, 400) : {}));
      const { s, diagnostics } = shipper(logs.client);
      s.write('x');
      await s.flush();
      s.write('y');
      await s.flush();
      expect(s.stats().state).toBe('disabled');
      expect(logs.puts()).toHaveLength(0);
      expect(diagnostics[0]!.event).toBe('logging.cloudwatch_disabled');
    }
  });

  it('bounds memory: drops and reports events beyond the queue limit', async () => {
    const logs = fakeLogs();
    const { s, diagnostics } = shipper(logs.client, { maxQueueEvents: 100 });
    for (let i = 0; i < 150; i += 1) s.write(`{"i":${i}}`);
    expect(s.stats()).toMatchObject({ queued: 100, dropped: 50 });
    await s.flush();
    const messages = logs.puts().flatMap((p) => (p.input.logEvents as { message: string }[]).map((e) => e.message));
    expect(messages.some((m) => m.includes('logging.events_dropped'))).toBe(true);
    expect(diagnostics.find((d) => d.event === 'logging.events_dropped')?.fields.count).toBe(50);
  });

  it('splits batches by the CloudWatch size limit and keeps timestamps non-decreasing', async () => {
    const logs = fakeLogs();
    let clock = 1_000_000;
    const { s } = shipper(logs.client, { maxBatchBytes: 2_000, now: () => (clock -= 10) });
    for (let i = 0; i < 20; i += 1) s.write('x'.repeat(200));
    await s.flush();
    expect(logs.puts().length).toBeGreaterThan(1);
    for (const put of logs.puts()) {
      const events = put.input.logEvents as { message: string; timestamp: number }[];
      expect(events.reduce((n, e) => n + Buffer.byteLength(e.message) + 26, 0)).toBeLessThanOrEqual(2_000);
      for (let i = 1; i < events.length; i += 1) expect(events[i]!.timestamp).toBeGreaterThanOrEqual(events[i - 1]!.timestamp);
    }
  });

  it('never blocks shutdown longer than the timeout when CloudWatch hangs', async () => {
    const logs = fakeLogs((cmd) => (cmd instanceof PutLogEventsCommand ? new Promise(() => {}) : {}));
    const { s, diagnostics } = shipper(logs.client);
    s.write('x');
    const started = Date.now();
    await s.close(100);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(diagnostics.map((d) => d.event)).toContain('logging.shutdown_dropped');
  });
});

describe('createServiceLogger', () => {
  it('stays on stdout unless CloudWatch is enabled in production', () => {
    const send = vi.fn();
    for (const env of [{}, { LOG_SHIPPING: 'cloudwatch', NODE_ENV: 'development', AWS_REGION: 'ap-south-1', AWS_CLOUDWATCH_LOG_GROUP: '/fitzen/production' }]) {
      const logging = createServiceLogger('svc', 'silent', env as NodeJS.ProcessEnv, { client: { send } });
      expect(logging.shipper).toBeNull();
    }
    expect(send).not.toHaveBeenCalled();
  });

  it('requires region and log group when shipping is on', () => {
    expect(() => createServiceLogger('svc', 'info', { LOG_SHIPPING: 'cloudwatch', NODE_ENV: 'production' } as NodeJS.ProcessEnv)).toThrow(
      /AWS_REGION[\s\S]*AWS_CLOUDWATCH_LOG_GROUP/,
    );
  });

  it('ships redacted lines to CloudWatch in production', async () => {
    const logs = fakeLogs();
    const logging = createServiceLogger(
      'svc',
      'info',
      { LOG_SHIPPING: 'cloudwatch', NODE_ENV: 'production', AWS_REGION: 'ap-south-1', AWS_CLOUDWATCH_LOG_GROUP: '/fitzen/production' } as NodeJS.ProcessEnv,
      { client: logs.client },
    );
    expect(logging.shipper).not.toBeNull();
    logging.logger.info({ event: 'test.shipped', password: 'should-not-ship' }, 'shipped');
    await logging.flushLogs();
    const messages = logs.puts().flatMap((p) => (p.input.logEvents as { message: string }[]).map((e) => e.message));
    expect(messages.some((m) => m.includes('"event":"test.shipped"'))).toBe(true);
    expect(messages.join('')).not.toContain('should-not-ship');
    expect(messages.some((m) => m.includes('"message":"shipped"'))).toBe(true);
    const create = logs.sent.find((c) => c.name === 'CreateLogStreamCommand')!;
    expect(create.input.logGroupName).toBe('/fitzen/production');
    expect(String(create.input.logStreamName)).toMatch(/^svc\/\d{4}-\d{2}-\d{2}\//);
  });

  it('keeps accepting log calls when CloudWatch rejects every batch', async () => {
    const logs = fakeLogs((cmd) => (cmd instanceof CreateLogStreamCommand ? awsError('AccessDeniedException', 403) : {}));
    const logging = createServiceLogger(
      'svc',
      'info',
      { LOG_SHIPPING: 'cloudwatch', NODE_ENV: 'production', AWS_REGION: 'ap-south-1', AWS_CLOUDWATCH_LOG_GROUP: '/fitzen/production' } as NodeJS.ProcessEnv,
      { client: logs.client },
    );
    expect(() => logging.logger.info({ event: 'test.fallback' }, 'still logged')).not.toThrow();
    await logging.flushLogs();
    expect(logging.shipper?.stats()).toMatchObject({ state: 'closed', sent: 0 });
    expect(logging.shipper?.stats().dropped).toBeGreaterThan(0);
  });
});
