import { Router, type RequestHandler } from 'express';

export type HealthCheck = () => Promise<void>;

const CHECK_TIMEOUT_MS = 2_000;

async function runCheck(check: HealthCheck) {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      check(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), CHECK_TIMEOUT_MS);
      }),
    ]);
    return 'ok' as const;
  } catch {
    return 'fail' as const;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * `GET /health/live` and `GET /health` — process is up.
 * `GET /health/ready` and `GET /ready` — every dependency check passes (503 otherwise).
 */
export function healthRouter(service: string, checks: Record<string, HealthCheck>, isShuttingDown: () => boolean) {
  const router = Router();
  const live: RequestHandler = (_req, res) => {
    res.json({ status: 'ok', service });
  };
  router.get('/health/live', live);
  router.get('/health', live);
  const readyHandler: RequestHandler = async (_req, res) => {
    const entries = await Promise.all(
      Object.entries(checks).map(async ([name, check]) => [name, await runCheck(check)] as const),
    );
    const results = Object.fromEntries(entries);
    const ready = !isShuttingDown() && entries.every(([, status]) => status === 'ok');
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'not_ready',
      service,
      shuttingDown: isShuttingDown(),
      checks: results,
    });
  };
  router.get('/health/ready', readyHandler);
  router.get('/ready', readyHandler);
  return router;
}
