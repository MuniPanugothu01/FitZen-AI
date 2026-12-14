import { hostname } from 'node:os';
import { randomBytes } from 'node:crypto';
import { CloudWatchLogsClient } from '@aws-sdk/client-cloudwatch-logs';
import { pino } from 'pino';
import { z } from 'zod';
import { LogLevelSchema, NodeEnvSchema, parseEnv } from '../env';
import { loggerOptions, type Logger } from '../logger';
import { CloudWatchLogShipper, type LogsSender } from './cloudwatch';

const LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent'] as const;

export const LoggingEnvSchema = z
  .object({
    NODE_ENV: NodeEnvSchema,
    /** `stdout` everywhere by default; `cloudwatch` also ships to the log group below. */
    LOG_SHIPPING: z.enum(['stdout', 'cloudwatch']).default('stdout'),
    AWS_REGION: z.string().regex(/^[a-z]{2}(-[a-z]+)+-\d$/, 'Must be an AWS region such as ap-south-1').optional(),
    AWS_CLOUDWATCH_LOG_GROUP: z.string().regex(/^[\w#./-]{1,512}$/, 'Must be a CloudWatch log group name').optional(),
    /** Minimum level shipped to CloudWatch (stdout follows LOG_LEVEL). */
    AWS_LOG_LEVEL: LogLevelSchema,
    CLOUDWATCH_FLUSH_INTERVAL_MS: z.coerce.number().int().min(200).max(60_000).default(2_000),
    CLOUDWATCH_MAX_QUEUE_EVENTS: z.coerce.number().int().min(100).max(100_000).default(10_000),
  })
  .superRefine((env, ctx) => {
    if (env.LOG_SHIPPING === 'cloudwatch') {
      if (!env.AWS_REGION) ctx.addIssue({ code: 'custom', path: ['AWS_REGION'], message: 'Required when LOG_SHIPPING=cloudwatch' });
      if (!env.AWS_CLOUDWATCH_LOG_GROUP) {
        ctx.addIssue({ code: 'custom', path: ['AWS_CLOUDWATCH_LOG_GROUP'], message: 'Required when LOG_SHIPPING=cloudwatch' });
      }
    }
  });

export type LoggingEnv = z.infer<typeof LoggingEnvSchema>;

/** One stream per process: `<service>/<date>/<host>-<pid>-<random>` (no ':' or '*', which CloudWatch forbids). */
export function logStreamName(service: string, at = new Date()) {
  const host = hostname().replace(/[^\w.-]/g, '-').slice(0, 64);
  return `${service}/${at.toISOString().slice(0, 10)}/${host}-${process.pid}-${randomBytes(3).toString('hex')}`;
}

export type ServiceLogging = {
  logger: Logger;
  shipper: CloudWatchLogShipper | null;
  /** Flushes queued CloudWatch events; safe to call more than once. */
  flushLogs: () => Promise<void>;
};

const lower = (a: string, b: string) =>
  LEVELS.indexOf(a as (typeof LEVELS)[number]) <= LEVELS.indexOf(b as (typeof LEVELS)[number]) ? a : b;

/**
 * Logger for a service process. Always writes JSON to stdout; with
 * LOG_SHIPPING=cloudwatch and NODE_ENV=production it also queues the same
 * lines for CloudWatch.
 * Credentials come from the AWS default provider chain (IAM role in
 * production, env/profile locally) and are never read or logged here.
 */
export function createServiceLogger(
  service: string,
  level: string,
  source: NodeJS.ProcessEnv = process.env,
  deps: { client?: LogsSender } = {},
): ServiceLogging {
  const env = parseEnv(LoggingEnvSchema, source);
  const options = loggerOptions(service, level, { environment: env.NODE_ENV });

  if (env.LOG_SHIPPING !== 'cloudwatch' || env.NODE_ENV !== 'production') {
    const logger = pino(options);
    if (env.LOG_SHIPPING === 'cloudwatch') {
      logger.info({ event: 'logging.cloudwatch_skipped', reason: 'not_production' }, 'CloudWatch shipping runs only in production; logging to stdout');
    }
    return { logger, shipper: null, flushLogs: async () => {} };
  }

  const shipper = new CloudWatchLogShipper({
    client: deps.client ?? new CloudWatchLogsClient({ region: env.AWS_REGION, maxAttempts: 2 }),
    logGroupName: env.AWS_CLOUDWATCH_LOG_GROUP!,
    logStreamName: logStreamName(service),
    flushIntervalMs: env.CLOUDWATCH_FLUSH_INTERVAL_MS,
    maxQueueEvents: env.CLOUDWATCH_MAX_QUEUE_EVENTS,
  });
  const logger = pino(
    { ...options, level: lower(level, env.AWS_LOG_LEVEL) },
    pino.multistream([
      { stream: process.stdout, level: level as pino.Level },
      { stream: shipper, level: env.AWS_LOG_LEVEL as pino.Level },
    ]),
  );
  if (env.NODE_ENV === 'production' && source.AWS_ACCESS_KEY_ID) {
    logger.warn(
      { event: 'security.static_aws_keys' },
      'Long-lived AWS access keys are set; use an IAM role (task/instance role) in production',
    );
  }
  logger.info({ event: 'logging.cloudwatch_enabled', logGroup: env.AWS_CLOUDWATCH_LOG_GROUP, region: env.AWS_REGION }, 'shipping logs to CloudWatch');
  let closing: Promise<void> | null = null;
  return {
    logger,
    shipper,
    flushLogs: () => (closing ??= shipper.close()),
  };
}

/** Logs a fatal startup error, flushes shipped logs, then exits. */
export function exitAfterFatal(logging: ServiceLogging, err: Error, message: string): void {
  logging.logger.fatal({ event: 'service.start_failed', errName: err.name, errMessage: err.message }, message);
  void logging.flushLogs().finally(() => process.exit(1));
}
