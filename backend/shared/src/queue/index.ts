import type { z } from 'zod';
import type { Logger } from '../logger';
import { jobContext, runWithContext } from '../observability/context';
import type { RedisClient } from '../redis';

export class UnrecoverableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnrecoverableError';
  }
}

export type JobsOptions = {
  attempts?: number;
  backoff?: { type: 'fixed' | 'exponential'; delay: number; jitter?: number };
  removeOnComplete?: { age: number; count: number };
  removeOnFail?: { age: number; count: number };
};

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
  /** Deterministic id so duplicate submissions are de-duplicated. */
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

export type JobState = 'waiting' | 'active' | 'delayed' | 'completed' | 'failed';

export type StoredJob = {
  id: string;
  name: string;
  data: unknown;
  opts: JobsOptions;
  attemptsMade: number;
  attemptsStarted: number;
  state: JobState;
  returnvalue?: unknown;
  failedReason?: string;
  finishedOn?: number;
  logs: string[];
  delayUntil?: number;
};

export type Job = {
  id: string;
  name: string;
  data: unknown;
  attemptsMade: number;
  attemptsStarted: number;
  opts: JobsOptions;
  returnvalue?: unknown;
  failedReason?: string;
  finishedOn?: number;
  log: (message: string) => Promise<void>;
  remove: () => Promise<void>;
};

const jobKey = (queue: string, id: string) => `bull:${queue}:${id}`;
const waitKey = (queue: string) => `bull:${queue}:wait`;
const delayedKey = (queue: string) => `bull:${queue}:delayed`;
const completedKey = (queue: string) => `bull:${queue}:completed`;
const failedKey = (queue: string) => `bull:${queue}:failed`;
const activeKey = (queue: string) => `bull:${queue}:active`;

async function readJob(redis: RedisClient, queue: string, id: string): Promise<StoredJob | null> {
  const raw = await redis.get(jobKey(queue, id));
  if (!raw) return null;
  return JSON.parse(raw) as StoredJob;
}

async function writeJob(redis: RedisClient, queue: string, job: StoredJob) {
  await redis.set(jobKey(queue, job.id), JSON.stringify(job));
}

function asJob(redis: RedisClient, queue: string, stored: StoredJob): Job {
  return {
    id: stored.id,
    name: stored.name,
    data: stored.data,
    attemptsMade: stored.attemptsMade,
    attemptsStarted: stored.attemptsStarted,
    opts: stored.opts,
    returnvalue: stored.returnvalue,
    failedReason: stored.failedReason,
    finishedOn: stored.finishedOn,
    async log(message: string) {
      const current = (await readJob(redis, queue, stored.id)) ?? stored;
      current.logs.push(message);
      await writeJob(redis, queue, current);
    },
    async remove() {
      await redis.lrem(waitKey(queue), 0, stored.id);
      await redis.lrem(activeKey(queue), 0, stored.id);
      await redis.zrem(delayedKey(queue), stored.id);
      await redis.lrem(completedKey(queue), 0, stored.id);
      await redis.lrem(failedKey(queue), 0, stored.id);
      await redis.del(jobKey(queue, stored.id));
    },
  };
}

function backoffMs(opts: JobsOptions, attemptsMade: number) {
  const backoff = opts.backoff;
  if (!backoff) return 0;
  const base = backoff.type === 'fixed' ? backoff.delay : backoff.delay * 2 ** Math.max(0, attemptsMade - 1);
  const jitter = backoff.jitter ?? 0;
  if (!jitter) return base;
  return Math.round(base * (1 + (Math.random() * 2 - 1) * jitter));
}

async function trimList(redis: RedisClient, key: string, count: number) {
  const extra = (await redis.llen(key)) - count;
  for (let i = 0; i < extra; i += 1) await redis.rpop(key);
}

/** Queue handle used by producers, workers and inspection scripts. */
export class QueueHandle {
  constructor(
    readonly queueName: string,
    private readonly redis: RedisClient,
  ) {}

  async add(name: string, data: unknown, opts: JobsOptions & { jobId: string }) {
    const existing = await readJob(this.redis, this.queueName, opts.jobId);
    if (existing) return asJob(this.redis, this.queueName, existing);
    const stored: StoredJob = {
      id: opts.jobId,
      name,
      data,
      opts: { ...DEFAULT_JOB_OPTIONS, ...opts },
      attemptsMade: 0,
      attemptsStarted: 0,
      state: 'waiting',
      logs: [],
    };
    await writeJob(this.redis, this.queueName, stored);
    await this.redis.lpush(waitKey(this.queueName), stored.id);
    return asJob(this.redis, this.queueName, stored);
  }

  async getJob(id: string) {
    const stored = await readJob(this.redis, this.queueName, id);
    return stored ? asJob(this.redis, this.queueName, stored) : undefined;
  }

  async getJobState(id: string) {
    return (await readJob(this.redis, this.queueName, id))?.state ?? 'unknown';
  }

  async getJobLogs(id: string) {
    return { logs: (await readJob(this.redis, this.queueName, id))?.logs ?? [] };
  }

  async getJobs(states: JobState[], start = 0, end = -1) {
    const ids: string[] = [];
    for (const state of states) {
      if (state === 'waiting') ids.push(...(await this.redis.lrange(waitKey(this.queueName), 0, -1)));
      else if (state === 'delayed') ids.push(...(await this.redis.zrangebyscore(delayedKey(this.queueName), '-inf', '+inf')));
      else if (state === 'completed') ids.push(...(await this.redis.lrange(completedKey(this.queueName), 0, -1)));
      else if (state === 'failed') ids.push(...(await this.redis.lrange(failedKey(this.queueName), 0, -1)));
      else if (state === 'active') ids.push(...(await this.redis.lrange(activeKey(this.queueName), 0, -1)));
    }
    const slice = ids.slice(start, end < 0 ? undefined : end + 1);
    const jobs: Job[] = [];
    for (const id of slice) {
      const job = await this.getJob(id);
      if (job) jobs.push(job);
    }
    return jobs;
  }

  async getJobCounts(...states: JobState[]) {
    const counts: Record<string, number> = {};
    for (const state of states) {
      if (state === 'waiting') counts[state] = await this.redis.llen(waitKey(this.queueName));
      else if (state === 'delayed') counts[state] = await this.redis.zcard(delayedKey(this.queueName));
      else if (state === 'completed') counts[state] = await this.redis.llen(completedKey(this.queueName));
      else if (state === 'failed') counts[state] = await this.redis.llen(failedKey(this.queueName));
      else if (state === 'active') counts[state] = await this.redis.llen(activeKey(this.queueName));
    }
    return counts;
  }

  async clean(_grace: number, limit: number, state: 'completed' | 'failed') {
    const key = state === 'completed' ? completedKey(this.queueName) : failedKey(this.queueName);
    const ids = await this.redis.lrange(key, 0, limit - 1);
    for (const id of ids) {
      await this.redis.lrem(key, 0, id);
      await this.redis.del(jobKey(this.queueName, id));
    }
    return ids;
  }

  async obliterate(_opts?: { force?: boolean }) {
    const keys = await this.redis.keys(`bull:${this.queueName}:*`);
    if (keys.length) await this.redis.del(...keys);
  }

  close() {
    return Promise.resolve();
  }
}

/** Producer for one queue. Validates payloads before they reach Redis. */
export class QueueProducer {
  readonly queue: QueueHandle;

  constructor(
    readonly queueName: string,
    connection: RedisClient,
    private readonly logger: Logger,
  ) {
    this.queue = new QueueHandle(queueName, connection);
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
  connection: RedisClient;
  logger: Logger;
  concurrency?: number;
  /** Queue-wide cap: at most `max` jobs start per `duration` ms across all workers. */
  limiter?: { max: number; duration: number };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handlers: JobHandler<any>[];
};

export type QueueWorker = {
  close: () => Promise<void>;
  isRunning: () => boolean;
  waitUntilReady: () => Promise<void>;
};

async function promoteDelayed(redis: RedisClient, queue: string) {
  const due = await redis.zrangebyscore(delayedKey(queue), '-inf', Date.now());
  for (const id of due) {
    await redis.zrem(delayedKey(queue), id);
    const job = await readJob(redis, queue, id);
    if (!job || job.state !== 'delayed') continue;
    job.state = 'waiting';
    job.delayUntil = undefined;
    await writeJob(redis, queue, job);
    await redis.lpush(waitKey(queue), id);
  }
}

async function claimJob(redis: RedisClient, queue: string): Promise<StoredJob | null> {
  await promoteDelayed(redis, queue);
  const id = await redis.rpop(waitKey(queue));
  if (!id) return null;
  const job = await readJob(redis, queue, id);
  if (!job || job.state === 'completed' || job.state === 'failed') return null;
  job.state = 'active';
  job.attemptsMade += 1;
  job.attemptsStarted += 1;
  await writeJob(redis, queue, job);
  await redis.lpush(activeKey(queue), id);
  return job;
}

/**
 * Worker that validates each payload. Invalid payloads and unknown job names
 * fail permanently (no retries). Handlers throw `UnrecoverableError` for
 * errors that must not be retried.
 */
export function createQueueWorker(options: WorkerOptions): QueueWorker {
  const byName = new Map(options.handlers.map((h) => [h.definition.name, h]));
  const { logger, queueName, connection: redis } = options;
  const concurrency = options.concurrency ?? 5;
  let running = true;
  let active = 0;
  let consecutivePollFailures = 0;
  const limiterHits: number[] = [];

  const finish = async (job: StoredJob, state: 'completed' | 'failed', extra: Partial<StoredJob>) => {
    Object.assign(job, extra, { state, finishedOn: Date.now() });
    await writeJob(redis, queueName, job);
    await redis.lrem(activeKey(queueName), 0, job.id);
    const list = state === 'completed' ? completedKey(queueName) : failedKey(queueName);
    await redis.lpush(list, job.id);
    const keep = state === 'completed' ? job.opts.removeOnComplete?.count : job.opts.removeOnFail?.count;
    if (keep) await trimList(redis, list, keep);
  };

  const retry = async (job: StoredJob) => {
    await redis.lrem(activeKey(queueName), 0, job.id);
    const delay = backoffMs(job.opts, job.attemptsMade);
    if (delay > 0) {
      job.state = 'delayed';
      job.delayUntil = Date.now() + delay;
      await writeJob(redis, queueName, job);
      await redis.zadd(delayedKey(queueName), job.delayUntil, job.id);
      return;
    }
    job.state = 'waiting';
    await writeJob(redis, queueName, job);
    await redis.lpush(waitKey(queueName), job.id);
  };

  const allowedByLimiter = () => {
    if (!options.limiter) return true;
    const cutoff = Date.now() - options.limiter.duration;
    while (limiterHits.length && limiterHits[0]! < cutoff) limiterHits.shift();
    if (limiterHits.length >= options.limiter.max) return false;
    limiterHits.push(Date.now());
    return true;
  };

  const runOne = async () => {
    if (!allowedByLimiter()) return false;
    const stored = await claimJob(redis, queueName);
    if (!stored) return false;
    const job = asJob(redis, queueName, stored);
    const entry = byName.get(stored.name);
    try {
      if (!entry) throw new UnrecoverableError(`No handler for job ${stored.name}`);
      const parsed = entry.definition.schema.safeParse(stored.data);
      if (!parsed.success) throw new UnrecoverableError(`Invalid payload for job ${stored.name}`);
      const data = parsed.data as { correlationId?: unknown; userId?: unknown };
      const ctx = jobContext(
        stored.id,
        typeof data.correlationId === 'string' ? data.correlationId : null,
        typeof data.userId === 'string' ? data.userId : undefined,
      );
      const result = await runWithContext(ctx, () => entry.handle(parsed.data, job));
      const latest = (await readJob(redis, queueName, stored.id)) ?? stored;
      await finish(latest, 'completed', { returnvalue: result });
      logger.info(
        { event: 'job.completed', queue: queueName, job: stored.name, jobId: stored.id, attempts: latest.attemptsMade },
        'job completed',
      );
    } catch (err) {
      const error = err as Error;
      const latest = (await readJob(redis, queueName, stored.id)) ?? stored;
      const maxAttempts = latest.opts.attempts ?? 1;
      const permanent = error instanceof UnrecoverableError || latest.attemptsMade >= maxAttempts;
      if (permanent) {
        await finish(latest, 'failed', { failedReason: error.message });
        logger.error(
          {
            event: 'job.failed',
            queue: queueName,
            job: stored.name,
            jobId: stored.id,
            attemptsMade: latest.attemptsMade,
            maxAttempts,
            final: true,
            errName: error.name,
            errMessage: error.message,
          },
          'job failed permanently',
        );
      } else {
        latest.failedReason = error.message;
        await retry(latest);
        logger.warn(
          {
            event: 'job.retry',
            queue: queueName,
            job: stored.name,
            jobId: stored.id,
            attemptsMade: latest.attemptsMade,
            maxAttempts,
            final: false,
            errName: error.name,
            errMessage: error.message,
          },
          'job failed, will retry',
        );
      }
    }
    return true;
  };

  const loop = async () => {
    while (running) {
      try {
        if (active >= concurrency) {
          await new Promise((r) => setTimeout(r, 25));
          continue;
        }
        active += 1;
        const worked = await runOne();
        active -= 1;
        consecutivePollFailures = 0;
        // ponytail: 1s idle poll keeps Upstash REST quota usable; drop to ~150ms if jobs need snappier pickup.
        if (!worked) await new Promise((r) => setTimeout(r, 1_000));
      } catch (err) {
        active = Math.max(0, active - 1);
        consecutivePollFailures += 1;
        const delayMs = Math.min(30_000, 1_000 * 2 ** Math.min(consecutivePollFailures - 1, 5));
        logger.error(
          {
            event: 'worker.error',
            operation: 'worker.loop',
            queue: queueName,
            consecutiveFailures: consecutivePollFailures,
            retryInMs: delayMs,
            errName: (err as Error).name,
            errMessage: (err as Error).message,
          },
          'worker poll failed; backing off before retry',
        );
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  };

  const loops = Array.from({ length: concurrency }, () => loop());

  return {
    isRunning: () => running,
    waitUntilReady: async () => {},
    async close() {
      running = false;
      await Promise.all(loops);
      while (active > 0) await new Promise((r) => setTimeout(r, 25));
    },
  };
}

/** Counts by state, for health/inspection endpoints and scripts. */
export async function queueCounts(queue: QueueHandle) {
  return queue.getJobCounts('waiting', 'active', 'delayed', 'completed', 'failed');
}
