/**
 * BullMQ proof against a real Redis server: a job is added, processed,
 * retried with backoff, and inspected; invalid and permanent failures are not
 * retried; duplicate job ids are de-duplicated.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { Queue, type Job } from 'bullmq';
import { z } from 'zod';
import { createRedis } from '@fitzen/backend-shared';
import {
  InvalidJobPayloadError,
  QueueProducer,
  UnrecoverableError,
  createQueueWorker,
  defineJob,
  handler,
  queueCounts,
} from '@fitzen/backend-shared/queue';
import { captureLogger, uniqueSuffix, waitFor } from '../../../test-support/helpers';

const queueName = `proof-${uniqueSuffix()}`;
const { logger } = captureLogger('queue-proof');
const redisUrl = inject('redisUrl');
const producerConn = createRedis(redisUrl, { role: 'worker', logger, name: 'proof-producer' });
const workerConn = createRedis(redisUrl, { role: 'worker', logger, name: 'proof-worker' });
const producer = new QueueProducer(queueName, producerConn, logger);

const FlakyJob = defineJob({
  queue: queueName,
  name: 'flaky',
  schema: z.strictObject({ ref: z.string().regex(/^[a-z0-9]+$/), failTimes: z.number().int().min(0) }),
  jobId: (data) => `flaky_${data.ref}`,
  options: { attempts: 3, backoff: { type: 'exponential', delay: 100 } },
});
const PermanentJob = defineJob({
  queue: queueName,
  name: 'permanent',
  schema: z.strictObject({ ref: z.string() }),
  jobId: (data) => `permanent_${data.ref}`,
  options: { attempts: 5, backoff: { type: 'fixed', delay: 100 } },
});

const attemptsSeen = new Map<string, number>();
const worker = createQueueWorker({
  queueName,
  connection: workerConn,
  logger,
  handlers: [
    handler(FlakyJob, async (data, job: Job) => {
      const seen = (attemptsSeen.get(data.ref) ?? 0) + 1;
      attemptsSeen.set(data.ref, seen);
      await job.log(`attempt ${seen}`);
      if (seen <= data.failTimes) throw new Error(`transient failure ${seen}`);
      return { ok: true, attempts: seen };
    }),
    handler(PermanentJob, async () => {
      throw new UnrecoverableError('permanent failure');
    }),
  ],
});

const queue = producer.queue as Queue;

/** Reads the state first, then the job, so the job hash is final when inspected. */
const waitForState = (id: string, state: 'completed' | 'failed') =>
  waitFor(async () => ((await queue.getJobState(id)) === state ? queue.getJob(id) : null));

beforeAll(async () => {
  await worker.waitUntilReady();
});

afterAll(async () => {
  await worker.close();
  await queue.obliterate({ force: true });
  await producer.close();
  await Promise.all([producerConn.quit(), workerConn.quit()]);
});

describe('BullMQ on real Redis', () => {
  it('adds, processes and retries a job, then exposes it for inspection', async () => {
    const job = await producer.add(FlakyJob, { ref: 'retry1', failTimes: 1 });
    expect(job.id).toBe('flaky_retry1');

    const finished = await waitForState('flaky_retry1', 'completed');
    expect(finished.attemptsMade).toBe(2);
    expect(finished.returnvalue).toEqual({ ok: true, attempts: 2 });
    const { logs } = await queue.getJobLogs('flaky_retry1');
    expect(logs).toEqual(['attempt 1', 'attempt 2']);
    expect((await queueCounts(queue)).completed).toBeGreaterThanOrEqual(1);
  });

  it('stops after the bounded number of attempts and keeps the failure inspectable', async () => {
    await producer.add(FlakyJob, { ref: 'exhaust1', failTimes: 99 });
    const failed = await waitForState('flaky_exhaust1', 'failed');
    expect(failed.attemptsMade).toBe(3);
    expect(failed.failedReason).toBe('transient failure 3');
    const failedIds = (await queue.getJobs(['failed'])).map((j) => j.id);
    expect(failedIds).toContain('flaky_exhaust1');
  });

  it('does not retry unrecoverable errors', async () => {
    await producer.add(PermanentJob, { ref: 'p1' });
    const failed = await waitForState('permanent_p1', 'failed');
    expect(failed.failedReason).toBe('permanent failure');
    expect(failed.attemptsMade).toBeLessThanOrEqual(1);
    expect(failed.attemptsStarted).toBe(1);
  });

  it('rejects invalid payloads before they reach Redis', async () => {
    await expect(producer.add(FlakyJob, { ref: 'BAD REF', failTimes: 0 })).rejects.toBeInstanceOf(InvalidJobPayloadError);
    await expect(
      producer.add(FlakyJob, { ref: 'ok', failTimes: 0, password: 'secret' } as never),
    ).rejects.toBeInstanceOf(InvalidJobPayloadError);
  });

  it('fails payloads that bypassed the producer without retrying', async () => {
    await queue.add('flaky', { ref: 'x', failTimes: 'nope' }, { jobId: 'flaky_tampered', attempts: 5 });
    const failed = await waitForState('flaky_tampered', 'failed');
    expect(failed.failedReason).toContain('Invalid payload');
    expect(failed.attemptsStarted).toBe(1);
  });

  it('de-duplicates jobs with the same id', async () => {
    const a = await producer.add(FlakyJob, { ref: 'dup1', failTimes: 0 });
    const b = await producer.add(FlakyJob, { ref: 'dup1', failTimes: 0 });
    expect(a.id).toBe(b.id);
    await waitForState('flaky_dup1', 'completed');
    expect(attemptsSeen.get('dup1')).toBe(1);
  });

  it('applies retention defaults', async () => {
    const job = await queue.getJob('flaky_retry1');
    expect(job?.opts.removeOnComplete).toEqual({ age: 86_400, count: 1_000 });
    expect(job?.opts.removeOnFail).toEqual({ age: 604_800, count: 5_000 });
  });
});
