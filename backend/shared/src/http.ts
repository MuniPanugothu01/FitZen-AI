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

export type RequestContext = {
  requestId: string;
  correlationId: string;
  userId?: string;
  sessionId?: string;
};

const ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;

export function getContext(res: Response): RequestContext {
  return res.locals.ctx as RequestContext;
}

/**
 * Assigns a request id. Incoming ids are only reused when `trustIncoming` is
 * true (services behind the gateway); the public gateway always mints its own.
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
      incomingCorrelationId && ID_PATTERN.test(incomingCorrelationId)
        ? incomingCorrelationId
        : requestId;
    res.locals.ctx = { requestId, correlationId } satisfies RequestContext;
    res.setHeader(REQUEST_ID_HEADER, requestId);
    res.setHeader(CORRELATION_ID_HEADER, correlationId);
    next();
  };
}

/** Logs method, path (no query string), status and latency. Never bodies. */
export function requestLogger(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const started = process.hrtime.bigint();
    res.on('finish', () => {
      const ctx = getContext(res);
      logger.info(
        {
          requestId: ctx?.requestId,
          correlationId: ctx?.correlationId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Number(process.hrtime.bigint() - started) / 1e6,
        },
        'request',
      );
    });
    next();
  };
}

export type SecurityOptions = {
  corsOrigins: string[];
  bodyLimit?: string;
};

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
  app.use(express.json({ limit: options.bodyLimit ?? '32kb', strict: true }));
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
  return (err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);
    const requestId = getContext(res)?.requestId;

    if (err instanceof AppError) {
      res.status(err.status).json({
        error: { code: err.code, message: err.message, details: err.details, requestId },
      });
      return;
    }

    const parserError = err as BodyParserError;
    if (parserError?.type === 'entity.too.large') {
      res.status(413).json({
        error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.', requestId },
      });
      return;
    }
    if (parserError?.type === 'entity.parse.failed' || parserError?.status === 400) {
      res.status(400).json({
        error: { code: 'VALIDATION_FAILED', message: 'Malformed JSON body.', requestId },
      });
      return;
    }

    logger.error(
      { requestId, errName: (err as Error)?.name, errMessage: (err as Error)?.message },
      'unhandled error',
    );
    res.status(500).json({
      error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.', requestId },
    });
  };
}
