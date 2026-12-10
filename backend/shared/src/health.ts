import { Router } from 'express';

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
 * `GET /health/live` — process is up.
 * `GET /health/ready` — every dependency check passes (503 otherwise).
 */
export function healthRouter(service: string, checks: Record<string, HealthCheck>, isShuttingDown: () => boolean) {
  const router = Router();
  router.get('/health/live', (_req, res) => {
    res.json({ status: 'ok', service });
  });
  router.get('/health/ready', async (_req, res) => {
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
  });
  return router;
}
