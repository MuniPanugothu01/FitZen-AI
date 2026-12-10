/**
 * Prints auth-jobs counts and recent failed/completed jobs.
 * Usage (PowerShell, from backend/services/auth-service): npm run queue:inspect
 * Payloads hold only user ids, so nothing sensitive is printed.
 */
import { Queue } from 'bullmq';
import { createLogger, createRedis } from '@fitzen/backend-shared';
import { queueCounts } from '@fitzen/backend-shared/queue';
import { AUTH_QUEUE } from '../src/config';

const url = process.env.REDIS_URL;
if (!url) {
  console.error('REDIS_URL is not set');
  process.exit(1);
}
const logger = createLogger('queue-inspect', 'warn');
const redis = createRedis(url, { role: 'worker', logger, name: 'queue-inspect' });
const queue = new Queue(AUTH_QUEUE, { connection: redis });

const summarize = (job: Awaited<ReturnType<Queue['getJobs']>>[number]) => ({
  id: job.id,
  name: job.name,
  attemptsMade: job.attemptsMade,
  maxAttempts: job.opts.attempts,
  failedReason: job.failedReason || undefined,
  finishedOn: job.finishedOn ? new Date(job.finishedOn).toISOString() : undefined,
});

try {
  console.log(`Queue: ${AUTH_QUEUE}`);
  console.table(await queueCounts(queue));
  const failed = await queue.getJobs(['failed'], 0, 9);
  if (failed.length) {
    console.log('Recent failed jobs:');
    console.table(failed.map(summarize));
  }
  const completed = await queue.getJobs(['completed'], 0, 9);
  if (completed.length) {
    console.log('Recent completed jobs:');
    console.table(completed.map(summarize));
  }
} finally {
  await queue.close();
  await redis.quit();
}
