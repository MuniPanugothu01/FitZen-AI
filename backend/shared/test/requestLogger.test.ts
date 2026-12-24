import { describe, expect, it } from 'vitest';
import express from 'express';
import { createServer } from 'node:http';
import { Writable } from 'node:stream';
import { createLogger, errorHandler, requestContext, requestLogger } from '../src';

async function withApp(run: (url: string, records: () => Record<string, unknown>[]) => Promise<void>) {
  const lines: string[] = [];
  const logger = createLogger(
    'gateway',
    'info',
    new Writable({
      write(chunk, _e, cb) {
        lines.push(chunk.toString());
        cb();
      },
    }),
    { environment: 'test' },
  );
  const app = express();
  app.use(requestContext({ trustIncomingIds: true }));
  app.use(requestLogger(logger));
  app.get('/v1/ok', (_req, res) => res.json({ ok: true }));
  app.get('/v1/missing', (_req, _res, next) => next(Object.assign(new Error('nope'), { status: 400, type: 'entity.parse.failed' })));
  app.use(errorHandler(logger));
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const url = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;
  try {
    await run(url, () => lines.map((line) => JSON.parse(line) as Record<string, unknown>));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

describe('request logger', () => {
  it('records operation, statusCode, duration and correlation ids', async () => {
    await withApp(async (url, records) => {
      const res = await fetch(`${url}/v1/ok`, { headers: { 'x-request-id': 'req-logger-01', 'x-correlation-id': 'corr-logger-01' } });
      expect(res.status).toBe(200);
      const line = records().find((row) => row.event === 'http.request');
      expect(line).toMatchObject({
        service: 'gateway',
        operation: 'GET /v1/ok',
        statusCode: 200,
        requestId: 'req-logger-01',
        correlationId: 'corr-logger-01',
        message: 'request',
      });
      expect(typeof line?.durationMs).toBe('number');
    });
  });
});
