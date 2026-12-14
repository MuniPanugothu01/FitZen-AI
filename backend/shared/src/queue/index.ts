import { Queue, UnrecoverableError, Worker, type Job, type JobsOptions } from 'bullmq';
import type { Redis } from 'ioredis';
import type { z } from 'zod';
import type { Logger } from '../logger';
import { jobContext, runWithContext } from '../observability/context';

export { UnrecoverableError };

/**
 * Bounded retries with exponential backoff (5s, 10s, 20s, 40s) and retention
 * so completed/failed jobs stay inspectable without growing forever.
 */
export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 5_000 },
  removeOnComplete: { age: 24 * 60 * 60, count: 1_000 },
  removeOnFail: { age: 7 * 24 * 60 * 60, count: 5_000 },
};

const JOB_ID_PATTERN = /^[A-Za-z0-9_-]{8,200}$/;

export type JobDefinition<S extends z.ZodType> = {
  queue: string;
  name: string;
  schema: S;
  /** Deterministic id so duplicate submissions are de-duplicated by BullMQ. */
  jobId: (data: z.infer<S>) => string;
  options?: JobsOptions;
};

export function defineJob<S extends z.ZodType>(definition: JobDefinition<S>) {
  return definition;
}

export class InvalidJobPayloadError extends Error {
  constructor(jobName: string) {
    super(`Invalid payload for job ${jobName}`);
    this.name = 'InvalidJobPayloadError';
  }
}

/** Producer for one queue. Validates payloads before they reach Redis. */
export class QueueProducer {
  readonly queue: Queue;

  constructor(
    readonly queueName: string,
    connection: Redis,
    private readonly logger: Logger,
  ) {
    this.queue = new Queue(queueName, {
      connection,
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
      skipWaitingForReady: true,
    });
    this.queue.on('error', (err: Error) =>
      logger.error({ queue: queueName, errName: err.name }, 'queue error'),
    );
  }

  async add<S extends z.ZodType>(definition: JobDefinition<S>, data: z.infer<S>) {
    if (definition.queue !== this.queueName) {
      throw new Error(`Job ${definition.name} belongs to queue ${definition.queue}`);
    }
    const parsed = definition.schema.safeParse(data);
    if (!parsed.success) throw new InvalidJobPayloadError(definition.name);
    const jobId = definition.jobId(parsed.data);
    if (!JOB_ID_PATTERN.test(jobId)) throw new Error(`Invalid job id for ${definition.name}`);

    const job = await this.queue.add(definition.name, parsed.data, {
      ...DEFAULT_JOB_OPTIONS,
      ...definition.options,
      jobId,
    });
    this.logger.info({ queue: this.queueName, job: definition.name, jobId }, 'job enqueued');
    return job;
  }

  close() {
    return this.queue.close();
  }
}

export type JobHandler<S extends z.ZodType> = {
  definition: JobDefinition<S>;
  handle: (data: z.infer<S>, job: Job) => Promise<unknown>;
};

export function handler<S extends z.ZodType>(
  definition: JobDefinition<S>,
  handle: (data: z.infer<S>, job: Job) => Promise<unknown>,
): JobHandler<S> {
  return { definition, handle };
}

export type WorkerOptions = {
  queueName: string;
  connection: Redis;
  logger: Logger;
  concurrency?: number;
  /** Queue-wide cap: at most `max` jobs start per `duration` ms across all workers. */
  limiter?: { max: number; duration: number };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handlers: JobHandler<any>[];
};

/**
 * Worker that validates each payload. Invalid payloads and unknown job names
 * fail permanently (no retries). Handlers throw `UnrecoverableError` for
 * errors that must not be retried.
 */
export function createQueueWorker(options: WorkerOptions): Worker {
  const byName = new Map(options.handlers.map((h) => [h.definition.name, h]));
  const { logger, queueName } = options;

  const worker = new Worker(
    queueName,
    async (job: Job) => {
      const entry = byName.get(job.name);
      if (!entry) throw new UnrecoverableError(`No handler for job ${job.name}`);
      const parsed = entry.definition.schema.safeParse(job.data);
      if (!parsed.success) throw new UnrecoverableError(`Invalid payload for job ${job.name}`);
      // Logs written while the job runs carry its id and the originating request's correlation id.
      const data = parsed.data as { correlationId?: unknown; userId?: unknown };
      const ctx = jobContext(
        String(job.id ?? job.name),
        typeof data.correlationId === 'string' ? data.correlationId : null,
        typeof data.userId === 'string' ? data.userId : undefined,
      );
      return runWithContext(ctx, () => entry.handle(parsed.data, job));
    },
    {
      connection: options.connection,
      concurrency: options.concurrency ?? 5,
      ...(options.limiter ? { limiter: options.limiter } : {}),
      autorun: true,
    },
  );

  worker.on('completed', (job: Job) =>
    logger.info({ event: 'job.completed', queue: queueName, job: job.name, jobId: job.id, attempts: job.attemptsMade }, 'job completed'),
  );
  worker.on('failed', (job: Job | undefined, err: Error) => {
    const maxAttempts = job?.opts.attempts ?? 1;
    const final = !job || err instanceof UnrecoverableError || job.attemptsMade >= maxAttempts;
    logger[final ? 'error' : 'warn'](
      {
        event: final ? 'job.failed' : 'job.retry',
        queue: queueName,
        job: job?.name,
        jobId: job?.id,
        attemptsMade: job?.attemptsMade,
        maxAttempts,
        final,
        errName: err.name,
        errMessage: err.message,
      },
      final ? 'job failed permanently' : 'job failed, will retry',
    );
  });
  worker.on('error', (err: Error) => logger.error({ queue: queueName, errName: err.name }, 'worker error'));
  return worker;
}

/** Counts by state, for health/inspection endpoints and scripts. */
export async function queueCounts(queue: Queue) {
  return queue.getJobCounts('waiting', 'active', 'delayed', 'completed', 'failed');
}
