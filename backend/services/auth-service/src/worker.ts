import express from 'express';
import type { Server } from 'node:http';
import {
  closeServer,
  connectMongo,
  createRedis,
  createServiceLogger,
  exitAfterFatal,
  healthRouter,
  pingMongo,
  pingRedis,
  registerShutdown,
} from '@fitzen/backend-shared';
import { createQueueWorker } from '@fitzen/backend-shared/queue';
import { AUTH_QUEUE, loadConfig } from './config';
import { DevMailboxAdapter, SmtpAdapter, TestDomainRoutingAdapter, type EmailAdapter } from './email';
import { registerModels } from './models';
import { authJobHandlers } from './processors';

const config = loadConfig();
const logging = createServiceLogger('auth-worker', config.LOG_LEVEL);
const { logger } = logging;

async function main() {
  const conn = await connectMongo({
    uri: config.AUTH_MONGO_URI,
    dbName: config.AUTH_MONGO_DB,
    appName: 'fitzen-auth-worker',
    logger,
  });
  const models = registerModels(conn);
  const redis = createRedis(config.REDIS_URL, {
    role: 'worker',
    logger,
    name: 'auth-worker',
    requireTls: config.REDIS_REQUIRE_TLS,
  });

  let email: EmailAdapter;
  if (config.EMAIL_PROVIDER === 'smtp') {
    const smtp = await SmtpAdapter.create({
      host: config.SMTP_HOST!,
      port: config.SMTP_PORT,
      secure: config.SMTP_SECURE,
      user: config.SMTP_USER!,
      pass: config.SMTP_PASS!,
      from: config.EMAIL_FROM!,
    });
    try {
      await smtp.verify();
      logger.info({ host: config.SMTP_HOST, port: config.SMTP_PORT }, 'smtp connection verified');
    } catch (err) {
      // Keep running: jobs retry with backoff once the server/credentials work.
      const { code, responseCode } = err as { code?: string; responseCode?: number };
      logger.error({ host: config.SMTP_HOST, port: config.SMTP_PORT, code, responseCode }, 'smtp verification failed; check SMTP_* settings');
    }
    email =
      config.ENABLE_DEV_MAILBOX && config.NODE_ENV !== 'production'
        ? new TestDomainRoutingAdapter(smtp, new DevMailboxAdapter(models))
        : smtp;
  } else {
    email = new DevMailboxAdapter(models);
  }

  const worker = createQueueWorker({
    queueName: AUTH_QUEUE,
    connection: redis,
    logger,
    concurrency: 5,
    handlers: authJobHandlers({ config, models, email, logger }),
  });

  let server: Server | undefined;
  const { isShuttingDown } = registerShutdown(logger, [
    { name: 'health-http', run: async () => server && closeServer(server) },
    // Waits for active jobs to finish before closing.
    { name: 'worker', run: () => worker.close() },
    { name: 'redis', run: () => redis.quit() },
    { name: 'mongo', run: () => conn.close() },
  ], { flushLogs: logging.flushLogs });

  const health = express();
  health.disable('x-powered-by');
  health.use(
    healthRouter(
      'auth-worker',
      {
        mongo: () => pingMongo(conn),
        redis: () => pingRedis(redis),
        worker: async () => {
          if (!worker.isRunning()) throw new Error('worker not running');
        },
      },
      isShuttingDown,
    ),
  );
  server = health.listen(config.AUTH_WORKER_HEALTH_PORT, config.AUTH_HOST, () => {
    logger.info(
      { queue: AUTH_QUEUE, healthPort: config.AUTH_WORKER_HEALTH_PORT, emailProvider: config.EMAIL_PROVIDER },
      'auth-worker started',
    );
  });
}

main().catch((err: Error) => exitAfterFatal(logging, err, 'auth-worker failed to start'));
