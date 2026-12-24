import { randomUUID } from 'node:crypto';
import express, {
  type ErrorRequestHandler,
  type Express,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { z } from 'zod';
import { CORRELATION_ID_HEADER, REQUEST_ID_HEADER } from '@fitzen/contracts';
import { AppError, badRequest } from './errors';
import type { Logger } from './logger';
import { TRACEPARENT_HEADER, newSpanId, newTraceId, parseTraceparent, runWithContext, type TraceContext } from './observability/context';

/** The same object is the AsyncLocalStorage store, so identity set later (e.g. userId) reaches every log line. */
export type RequestContext = TraceContext;

const ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;

export function getContext(res: Response): RequestContext {
  return res.locals.ctx as RequestContext;
}

/**
 * Assigns request, correlation and trace ids and runs the rest of the request
 * inside that context. Incoming ids and `traceparent` are only reused when
 * `trustIncomingIds` is true (services behind the gateway); the public gateway
 * always mints its own. Each hop gets a fresh span id.
 */
export function requestContext(options: { trustIncomingIds: boolean }): RequestHandler {
  return (req, res, next) => {
    const incomingRequestId = req.header(REQUEST_ID_HEADER);
    const incomingCorrelationId = req.header(CORRELATION_ID_HEADER);
    const requestId =
      options.trustIncomingIds && incomingRequestId && ID_PATTERN.test(incomingRequestId)
        ? incomingRequestId
        : randomUUID();
    const correlationId =
      options.trustIncomingIds && incomingCorrelationId && ID_PATTERN.test(incomingCorrelationId)
        ? incomingCorrelationId
        : requestId;
    const parent = options.trustIncomingIds ? parseTraceparent(req.header(TRACEPARENT_HEADER)) : null;
    const ctx: RequestContext = { requestId, correlationId, traceId: parent?.traceId ?? newTraceId(), spanId: newSpanId() };
    res.locals.ctx = ctx;
    res.setHeader(REQUEST_ID_HEADER, requestId);
    res.setHeader(CORRELATION_ID_HEADER, correlationId);
    runWithContext(ctx, next);
  };
}

const statusCategory = (status: number) => (status >= 500 ? 'server_error' : status >= 400 ? 'client_error' : 'success');

/** Logs method, route path (no query string), status, error category and latency. Never bodies or headers. */
export function requestLogger(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      const status = res.statusCode;
      const fields = {
        event: 'http.request',
        operation: `${req.method} ${req.path}`,
        method: req.method,
        path: req.path,
        status,
        statusCode: status,
        outcome: statusCategory(status),
        ...(res.locals.errorCode ? { errorCode: res.locals.errorCode as string } : {}),
        ...(typeof res.locals.upstream === 'string' ? { upstream: res.locals.upstream } : {}),
        durationMs: Math.round((Number(process.hrtime.bigint() - started) / 1e6) * 10) / 10,
      };
      if (status >= 500) logger.error(fields, 'request');
      else logger.info(fields, 'request');
    });
    next();
  };
}

const DB_ERROR_NAMES = /^(Mongo|Mongoose|BSON|Version|Validation|Cast|DocumentNotFound)/;

export type SecurityOptions = {
  corsOrigins: string[];
  bodyLimit?: string;
  /**
   * Exact paths skipped by the global JSON parser. Each must parse its own
   * body with `jsonBody(limit)` in its route chain, after authentication.
   */
  largeBodyPaths?: string[];
};

export function jsonBody(limit: string) {
  return express.json({ limit, strict: true });
}

/** Helmet, explicit CORS allowlist, JSON body limit, no x-powered-by. */
export function applySecurity(app: Express, options: SecurityOptions) {
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Native mobile requests have no Origin header.
        if (!origin || options.corsOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: false,
      maxAge: 600,
    }),
  );
  const json = jsonBody(options.bodyLimit ?? '32kb');
  const exempt = new Set(options.largeBodyPaths ?? []);
  app.use((req, res, next) => (exempt.has(req.path) ? next() : json(req, res, next)));
}

export function parseWith<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw badRequest(
      'Some fields are invalid.',
      result.error.issues.map((issue) => ({
        path: issue.path.join('.') || '(body)',
        message: issue.message,
      })),
    );
  }
  return result.data;
}

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', 'Route not found.'));
};

type BodyParserError = Error & { type?: string; status?: number };

export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);
    const requestId = getContext(res)?.requestId;

    if (err instanceof AppError) {
      res.locals.errorCode = err.code;
      if (err.status === 401 || err.status === 403 || err.status === 429) {
        const event = err.status === 401 ? 'security.unauthenticated' : err.status === 403 ? 'security.forbidden' : 'security.rate_limited';
        logger.warn({ event, operation: `${req.method} ${req.path}`, method: req.method, path: req.path, errorCode: err.code, statusCode: err.status }, 'request rejected');
      }
      res.status(err.status).json({
        error: { code: err.code, message: err.message, details: err.details, requestId },
      });
      return;
    }

    const parserError = err as BodyParserError;
    if (parserError?.type === 'entity.too.large') {
      res.locals.errorCode = 'PAYLOAD_TOO_LARGE';
      res.status(413).json({
        error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.', requestId },
      });
      return;
    }
    if (parserError?.type === 'entity.parse.failed' || parserError?.status === 400) {
      res.locals.errorCode = 'VALIDATION_FAILED';
      res.status(400).json({
        error: { code: 'VALIDATION_FAILED', message: 'Malformed JSON body.', requestId },
      });
      return;
    }

    const errName = (err as Error)?.name ?? 'Error';
    const isDb = DB_ERROR_NAMES.test(errName);
    res.locals.errorCode = 'INTERNAL';
    logger.error(
      {
        event: isDb ? 'db.error' : 'app.exception',
        operation: `${req.method} ${req.path}`,
        errorCode: 'INTERNAL',
        statusCode: 500,
        errName,
        // Database messages can echo stored values (e.g. a duplicate key), so only their numeric code is kept.
        ...(isDb ? { dbErrorCode: (err as { code?: number }).code } : { errMessage: (err as Error)?.message }),
        method: req.method,
        path: req.path,
      },
      'unhandled error',
    );
    res.status(500).json({
      error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.', requestId },
    });
  };
}
