import type { RequestHandler } from 'express';
import { CORRELATION_ID_HEADER, IDEMPOTENCY_KEY_HEADER, REQUEST_ID_HEADER } from '@fitzen/contracts';
import {
  AppError,
  INTERNAL_AUTH_ERROR_HEADER,
  getContext,
  traceHeaders,
  type Logger,
} from '@fitzen/backend-shared';
import { internalAuthHeader } from '../security/service-auth';
import type { UpstreamTarget } from '../../types/service.types';
import { gatewayFetch } from './http-client';

const PASS_THROUGH_RESPONSE_HEADERS = [
  'content-type',
  'retry-after',
  'ratelimit-limit',
  'ratelimit-remaining',
  'idempotent-replayed',
  'cache-control',
  'etag',
];
const BINARY_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const BODY_METHODS = new Set(['POST', 'PUT', 'PATCH']);

export function safeUpstreamUrl(base: string, path: string, originalUrl: string) {
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('://') || path.includes('\\')) {
    throw new AppError(400, 'VALIDATION_FAILED', 'Invalid request path.');
  }
  const origin = new URL(base);
  const url = new URL(path, origin);
  if (url.origin !== origin.origin) {
    throw new AppError(400, 'VALIDATION_FAILED', 'Invalid request path.');
  }
  const query = originalUrl.split('?')[1];
  if (query) url.search = query;
  return url;
}

export function forwardTo(
  target: UpstreamTarget,
  options: { internalSecret: string; timeoutMs: number; logger: Logger },
): RequestHandler {
  return async (req, res, next) => {
    const ctx = getContext(res);
    const headers: Record<string, string> = {
      accept: 'application/json',
      [REQUEST_ID_HEADER]: ctx.requestId,
      [CORRELATION_ID_HEADER]: ctx.correlationId,
      ...traceHeaders(),
      ...(await internalAuthHeader(options.internalSecret, target.audience, {
        userId: ctx.userId,
        sessionId: ctx.sessionId,
        requestId: ctx.requestId,
      })),
    };
    const userAgent = req.header('user-agent');
    if (userAgent) headers['user-agent'] = userAgent.slice(0, 200);
    const idempotencyKey = req.header(IDEMPOTENCY_KEY_HEADER);
    if (idempotencyKey) headers[IDEMPOTENCY_KEY_HEADER] = idempotencyKey;
    const ifMatch = req.header('if-match');
    if (ifMatch) headers['if-match'] = ifMatch.slice(0, 32);

    let body: string | undefined;
    if (BODY_METHODS.has(req.method) && req.body !== undefined) {
      body = JSON.stringify(req.body);
      headers['content-type'] = 'application/json';
    }

    res.locals.upstream = target.name;
    const started = Date.now();
    const send = () =>
      gatewayFetch(safeUpstreamUrl(target.baseUrl, req.path, req.originalUrl), { method: req.method, headers, body }, options.timeoutMs);

    let upstream: Response;
    try {
      try {
        upstream = await send();
      } catch (first) {
        if (req.method !== 'GET') throw first;
        upstream = await send();
      }
    } catch (err) {
      if (err instanceof AppError) return next(err);
      const timedOut = (err as Error).name === 'TimeoutError';
      options.logger.warn(
        { event: timedOut ? 'upstream.timeout' : 'upstream.failed', upstream: target.name, timedOut, durationMs: Date.now() - started },
        'upstream request failed',
      );
      return next(
        timedOut
          ? new AppError(504, 'UPSTREAM_TIMEOUT', 'The service took too long to respond. Please try again.')
          : new AppError(502, 'UPSTREAM_UNAVAILABLE', 'Service temporarily unavailable. Please try again.'),
      );
    }

    const contentType = upstream.headers.get('content-type') ?? '';
    if (upstream.ok && BINARY_CONTENT_TYPES.some((type) => contentType.startsWith(type))) {
      const bytes = Buffer.from(await upstream.arrayBuffer());
      for (const name of PASS_THROUGH_RESPONSE_HEADERS) {
        const value = upstream.headers.get(name);
        if (value) res.setHeader(name, value);
      }
      return res.status(upstream.status).end(bytes);
    }

    const text = await upstream.text();
    if (upstream.headers.get(INTERNAL_AUTH_ERROR_HEADER)) {
      options.logger.error({ event: 'security.internal_auth_rejected', upstream: target.name }, 'upstream rejected internal credentials');
      return next(new AppError(502, 'UPSTREAM_UNAVAILABLE', 'Service temporarily unavailable. Please try again.'));
    }
    const isJson = upstream.headers.get('content-type')?.includes('application/json') ?? false;
    if (upstream.status >= 500 && !isJson) {
      return next(new AppError(502, 'UPSTREAM_UNAVAILABLE', 'Service temporarily unavailable. Please try again.'));
    }

    for (const name of PASS_THROUGH_RESPONSE_HEADERS) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    res.status(upstream.status);
    if (text.length === 0 || upstream.status === 204) return res.end();
    return res.send(text);
  };
}
