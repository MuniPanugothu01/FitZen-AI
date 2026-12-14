import { planJobId, type PlanGenerationJob, type PlanImagesJob } from '@fitzen/contracts';
import type { Logger } from '@fitzen/backend-shared';
import { UnrecoverableError } from '@fitzen/backend-shared/queue';
import type { TokenBudget } from './budget';
import { ContextError, type ContextClient } from './contextClient';
import type { AiModels } from './models';
import { runPlanWorkflow } from './planWorkflow';
import { ProviderError, type LlmProvider } from './providers/types';
import { SAFETY_RULES_VERSION } from './safety';

export const FAILURE_MESSAGES = {
  budget: 'Plan generation is paused for today. Please try again tomorrow.',
  profile: 'Finish setting up your profile to get a plan.',
  disabled: 'AI plans are turned off on this server.',
  generic: "We couldn't prepare your plan right now. Please try again later.",
} as const;

export type ProcessorDeps = {
  models: AiModels;
  contextClient: ContextClient;
  provider: LlmProvider | null;
  budget: TokenBudget;
  logger: Logger;
  maxTokens: number;
  /** Queues meal photos for a ready run; absent when no image provider is configured. */
  enqueueImages?: (job: PlanImagesJob) => Promise<unknown>;
};

export type JobMeta = { id?: string; attemptsMade: number; maxAttempts: number };

type Classified = { code: string; message: string; retryable: boolean };

function classify(err: unknown): Classified {
  if (err instanceof ContextError) {
    if (err.kind === 'not_found') return { code: 'profile_not_found', message: FAILURE_MESSAGES.profile, retryable: false };
    if (err.kind === 'unavailable') return { code: 'context_unavailable', message: FAILURE_MESSAGES.generic, retryable: true };
    return { code: `context_${err.kind}`, message: FAILURE_MESSAGES.generic, retryable: false };
  }
  if (err instanceof ProviderError) {
    const message = err.kind === 'budget_exceeded' ? FAILURE_MESSAGES.budget : FAILURE_MESSAGES.generic;
    return { code: `provider_${err.kind}`, message, retryable: err.retryable };
  }
  return { code: 'internal', message: FAILURE_MESSAGES.generic, retryable: true };
}

/**
 * Handles one plan job. Idempotent per job id: the run document is created
 * once, finished runs are never regenerated, and a job is superseded when the
 * user already has a newer request. Final failures are recorded on the run
 * (the job itself stays in BullMQ's failed set as the dead-letter record).
 */
export function createPlanProcessor(deps: ProcessorDeps) {
  const { PlanRun } = deps.models;

  return async function processPlanJob(data: PlanGenerationJob, meta: JobMeta) {
    const jobId = planJobId(data);
    const requestId = data.correlationId ?? jobId;
    const log = { jobId, delivery: meta.attemptsMade + 1 };

    const existing = await PlanRun.findOne({ jobId }).lean();
    const run = existing ?? await PlanRun.findOneAndUpdate(
      { jobId },
      {
        $setOnInsert: {
          jobId,
          userId: data.userId,
          profileVersion: data.profileVersion,
          attempt: data.attempt,
          reason: data.reason,
          status: 'queued',
          correlationId: data.correlationId ?? null,
        },
      },
      { upsert: true, returnDocument: 'after' },
    ).lean();
    if (!run) throw new Error('plan run upsert returned nothing');

    if (run.status === 'ready' || run.status === 'not_eligible' || run.status === 'superseded') {
      deps.logger.info({ ...log, status: run.status }, 'plan job already finished; skipping');
      return { skipped: run.status };
    }
    const newer = await PlanRun.exists({ userId: data.userId, attempt: { $gt: data.attempt } });
    if (newer) {
      await PlanRun.updateOne({ jobId }, { $set: { status: 'superseded', completedAt: new Date() } });
      deps.logger.info(log, 'plan job superseded by a newer request');
      return { skipped: 'superseded' };
    }
    if (!deps.provider) {
      await PlanRun.updateOne(
        { jobId },
        { $set: { status: 'failed', errorCode: 'provider_disabled', message: FAILURE_MESSAGES.disabled, completedAt: new Date() } },
      );
      return { skipped: 'disabled' };
    }

    await PlanRun.updateOne({ jobId }, { $set: { status: 'generating', errorCode: null, message: null }, $inc: { deliveries: 1 } });
    try {
      const ctx = await deps.contextClient.getPlanContext(data.userId, requestId);
      const result = await runPlanWorkflow(ctx, requestId, {
        provider: deps.provider,
        budget: deps.budget,
        logger: deps.logger,
        maxTokens: deps.maxTokens,
      });
      const common = { contextProfileVersion: ctx.profileVersion, rulesVersion: SAFETY_RULES_VERSION, completedAt: new Date() };
      if (result.kind === 'not_eligible') {
        await PlanRun.updateOne(
          { jobId, status: 'generating' },
          { $set: { ...common, status: 'not_eligible', message: result.message, provider: null } },
        );
        deps.logger.info(log, 'plan not generated: not eligible');
        return { status: 'not_eligible' };
      }
      const wantsImages = !!deps.enqueueImages && !!result.nutrition;
      const updated = await PlanRun.updateOne(
        { jobId, status: 'generating' },
        {
          $set: {
            ...common,
            status: 'ready',
            provider: deps.provider.name,
            model: result.model,
            nutrition: result.nutrition,
            workout: result.workout,
            notices: result.notices,
            usage: result.usage,
            imageStatus: wantsImages ? 'pending' : 'disabled',
          },
        },
      );
      deps.logger.info({ ...log, provider: deps.provider.name, ...result.usage }, 'plan ready');
      if (wantsImages && updated.modifiedCount > 0) {
        try {
          await deps.enqueueImages!({ userId: data.userId, runJobId: jobId, correlationId: data.correlationId });
        } catch (err) {
          await PlanRun.updateOne({ jobId }, { $set: { imageStatus: 'failed' } });
          deps.logger.warn({ ...log, errName: (err as Error).name }, 'could not queue meal images');
        }
      }
      return { status: 'ready' };
    } catch (err) {
      const failure = classify(err);
      const final = !failure.retryable || meta.attemptsMade + 1 >= meta.maxAttempts;
      await PlanRun.updateOne(
        { jobId },
        final
          ? { $set: { status: 'failed', errorCode: failure.code, message: failure.message, completedAt: new Date() } }
          : { $set: { status: 'queued', errorCode: failure.code } },
      );
      deps.logger.warn({ ...log, code: failure.code, final }, final ? 'plan job failed permanently' : 'plan job failed; will retry');
      if (!failure.retryable) throw new UnrecoverableError(failure.code);
      throw err instanceof Error ? err : new Error(failure.code);
    }
  };
}
