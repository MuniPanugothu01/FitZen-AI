import type { Server } from 'node:http';
import type { Logger } from './logger';

export type ShutdownTask = { name: string; run: () => Promise<unknown> };

/**
 * Graceful shutdown on SIGINT/SIGTERM: stop accepting work, finish in-flight
 * work, close connections, then exit. Forced exit after `timeoutMs`.
 */
export function registerShutdown(logger: Logger, tasks: ShutdownTask[], timeoutMs = 15_000) {
  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'shutting down');
    const force = setTimeout(() => {
      logger.error('shutdown timed out, forcing exit');
      process.exit(1);
    }, timeoutMs);
    force.unref();
    for (const task of tasks) {
      try {
        await task.run();
        logger.info({ task: task.name }, 'shutdown step done');
      } catch (err) {
        logger.error({ task: task.name, errName: (err as Error).name }, 'shutdown step failed');
      }
    }
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  return { isShuttingDown: () => shuttingDown };
}

export function closeServer(server: Server) {
  return new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
    server.closeIdleConnections?.();
  });
}
