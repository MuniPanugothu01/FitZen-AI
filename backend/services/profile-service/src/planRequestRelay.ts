import {
  AI_PLAN_QUEUE,
  PLAN_JOB_NAME,
  PLAN_JOB_OPTIONS,
  PlanGenerationJobSchema,
  planJobId,
} from '@fitzen/contracts';
import type { Logger } from '@fitzen/backend-shared';
import { defineJob, type QueueProducer } from '@fitzen/backend-shared/queue';
import type { ProfileModels } from './models';

export const planGenerationJob = defineJob({
  queue: AI_PLAN_QUEUE,
  name: PLAN_JOB_NAME,
  schema: PlanGenerationJobSchema,
  jobId: planJobId,
  options: { ...PLAN_JOB_OPTIONS, backoff: { ...PLAN_JOB_OPTIONS.backoff } },
});

/**
 * Publishes pending plan requests from profile documents to the ai-plan
 * queue. At-least-once: a crash between enqueue and marking leaves the
 * marker pending, and the deterministic job id makes the re-publish a no-op.
 */
export async function relayPendingPlanRequests(deps: { models: ProfileModels; producer: QueueProducer; logger: Logger; batch?: number }) {
  const pending = await deps.models.Profile.find(
    { 'planRequest.status': 'pending' },
    { userId: 1, planRequest: 1 },
  )
    .limit(deps.batch ?? 20)
    .lean();

  let published = 0;
  for (const doc of pending) {
    const request = doc.planRequest!;
    try {
      await deps.producer.add(planGenerationJob, {
        userId: doc.userId,
        profileVersion: request.profileVersion,
        reason: request.reason as 'onboarding_completed',
        attempt: 0,
      });
      await deps.models.Profile.updateOne(
        { userId: doc.userId, 'planRequest.status': 'pending', 'planRequest.profileVersion': request.profileVersion },
        { $set: { 'planRequest.status': 'enqueued', 'planRequest.enqueuedAt': new Date() } },
      );
      published += 1;
    } catch (err) {
      deps.logger.warn({ userId: doc.userId, errName: (err as Error).name }, 'plan request relay failed; will retry');
    }
  }
  return published;
}

export function startPlanRequestRelay(deps: { models: ProfileModels; producer: QueueProducer; logger: Logger; intervalMs: number }) {
  let running = false;
  let stopped = false;
  const tick = async () => {
    if (running || stopped) return;
    running = true;
    try {
      await relayPendingPlanRequests(deps);
    } catch (err) {
      deps.logger.warn({ errName: (err as Error).name }, 'plan request relay tick failed');
    } finally {
      running = false;
    }
  };
  const timer = setInterval(tick, deps.intervalMs);
  timer.unref();
  void tick();
  return {
    async stop() {
      stopped = true;
      clearInterval(timer);
      while (running) await new Promise((r) => setTimeout(r, 25));
    },
  };
}
