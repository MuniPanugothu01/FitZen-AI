import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';

/**
 * Correlation data for the current unit of work (HTTP request or job). Kept in
 * AsyncLocalStorage so every log line written while handling it is tagged,
 * and concurrent requests can never see each other's identifiers.
 */
export type TraceContext = {
  requestId: string;
  correlationId: string;
  traceId: string;
  spanId: string;
  userId?: string;
  sessionId?: string;
  jobId?: string;
};

const storage = new AsyncLocalStorage<TraceContext>();

export const TRACEPARENT_HEADER = 'traceparent';
const TRACEPARENT = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/;
const ZERO_TRACE = '0'.repeat(32);
const ZERO_SPAN = '0'.repeat(16);

export const newTraceId = () => randomBytes(16).toString('hex');
export const newSpanId = () => randomBytes(8).toString('hex');

/** Parses a W3C `traceparent`; returns null for anything malformed or all-zero. */
export function parseTraceparent(value: string | undefined | null): { traceId: string; parentSpanId: string } | null {
  if (!value) return null;
  const match = TRACEPARENT.exec(value.trim().toLowerCase());
  if (!match || match[1] === ZERO_TRACE || match[2] === ZERO_SPAN) return null;
  return { traceId: match[1]!, parentSpanId: match[2]! };
}

export const formatTraceparent = (traceId: string, spanId: string) => `00-${traceId}-${spanId}-01`;

export function currentContext(): TraceContext | undefined {
  return storage.getStore();
}

export function runWithContext<T>(ctx: TraceContext, fn: () => T): T {
  return storage.run(ctx, fn);
}

/** Context for background work (queue jobs, relays) that continues a request's correlation id. */
export function jobContext(jobId: string, correlationId?: string | null, userId?: string): TraceContext {
  return {
    requestId: jobId,
    correlationId: correlationId ?? jobId,
    traceId: newTraceId(),
    spanId: newSpanId(),
    jobId,
    ...(userId ? { userId } : {}),
  };
}

/** Headers that carry the current trace to another service. Identity is never forwarded this way. */
export function traceHeaders(): Record<string, string> {
  const ctx = storage.getStore();
  return ctx ? { [TRACEPARENT_HEADER]: formatTraceparent(ctx.traceId, ctx.spanId) } : {};
}
