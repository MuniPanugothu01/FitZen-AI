import type { Redis } from 'ioredis';
import {
  planImagePath,
  planJobId,
  type MealImage,
  type MealSlot,
  type PlanImageStatus,
  type PlanStatusResponse,
} from '@fitzen/contracts';
import { AppError, type Logger } from '@fitzen/backend-shared';
import type { QueueProducer } from '@fitzen/backend-shared/queue';
import { ContextError, type ContextClient } from './contextClient';
import { planGenerationJob } from './jobs';
import { ACTIVE_STATUSES, type AiModels, type PlanRunDoc } from './models';
import type { ProviderName } from './providers/types';

/** A queued/generating run untouched this long is treated as lost and no longer blocks regeneration. */
const STALE_ACTIVE_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const REGENERATE_LOCK_MS = 10_000;

export type PlanServiceDeps = {
  models: AiModels;
  producer: QueueProducer;
  redis: Redis;
  contextClient: ContextClient;
  provider: ProviderName | null;
  maxRegenerationsPerDay: number;
  logger: Logger;
  now?: () => Date;
};

const alreadyPreparing = () => new AppError(409, 'CONFLICT', 'Your plan is already being prepared.');
const unavailable = () => new AppError(503, 'UPSTREAM_UNAVAILABLE', 'Service temporarily unavailable.');

export function createPlanService(deps: PlanServiceDeps) {
  const { PlanRun, PlanImage } = deps.models;
  const now = deps.now ?? (() => new Date());

  const latestRun = (userId: string) =>
    PlanRun.findOne({ userId, status: { $ne: 'superseded' } })
      .sort({ attempt: -1 })
      .lean<PlanRunDoc>();

  const isActive = (run: PlanRunDoc | null) =>
    !!run && ACTIVE_STATUSES.includes(run.status) && now().getTime() - run.updatedAt.getTime() < STALE_ACTIVE_MS;

  const regenerationsToday = (userId: string) =>
    PlanRun.countDocuments({ userId, reason: 'user_requested', createdAt: { $gt: new Date(now().getTime() - DAY_MS) } });

  async function toResponse(userId: string, run: PlanRunDoc | null): Promise<PlanStatusResponse> {
    if (!deps.provider) {
      return {
        status: 'unavailable',
        profileVersion: null,
        updatedAt: null,
        provider: null,
        message: 'AI plans are turned off on this server.',
        plan: null,
        canRegenerate: false,
      };
    }
    const canRegenerate = !isActive(run) && (await regenerationsToday(userId)) < deps.maxRegenerationsPerDay;
    if (!run) {
      return { status: 'none', profileVersion: null, updatedAt: null, provider: null, message: null, plan: null, canRegenerate };
    }
    const status = run.status === 'superseded' ? 'queued' : run.status;
    return {
      status,
      profileVersion: run.contextProfileVersion ?? run.profileVersion,
      updatedAt: run.updatedAt.toISOString(),
      provider: (run.provider as ProviderName | null) ?? null,
      message: status === 'failed' || status === 'not_eligible' ? (run.message ?? null) : null,
      plan:
        status === 'ready'
          ? {
              nutrition: (run.nutrition as never) ?? null,
              workout: (run.workout as never) ?? null,
              notices: run.notices ?? [],
              imageStatus: (run.imageStatus as PlanImageStatus | undefined) ?? 'disabled',
              mealImages: await mealImages(userId, run),
            }
          : null,
      canRegenerate,
    };
  }

  async function mealImages(userId: string, run: PlanRunDoc): Promise<MealImage[]> {
    if (!run.imageStatus || run.imageStatus === 'disabled') return [];
    const images = await PlanImage.find({ runJobId: run.jobId, userId }).select({ slot: 1 }).lean();
    return images.map((image) => ({ slot: image.slot as MealSlot, url: planImagePath(String(image._id)) }));
  }

  async function queueRegeneration(userId: string, requestId: string, reason: 'user_requested' | 'plan_refresh' = 'user_requested') {
    if (isActive(await latestRun(userId))) throw alreadyPreparing();
    if (reason === 'user_requested' && (await regenerationsToday(userId)) >= deps.maxRegenerationsPerDay) {
      throw new AppError(429, 'RATE_LIMITED', "You've reached today's plan limit. Please try again tomorrow.");
    }

    let profileVersion: number;
    try {
      profileVersion = (await deps.contextClient.getPlanContext(userId, requestId)).profileVersion;
    } catch (err) {
      if (err instanceof ContextError && err.kind === 'not_found') {
        throw new AppError(404, 'PROFILE_NOT_FOUND', 'Finish setting up your profile to get a plan.');
      }
      deps.logger.warn({ requestId, kind: (err as ContextError).kind }, 'context unavailable for regeneration');
      throw unavailable();
    }

    const top = await PlanRun.findOne({ userId }).sort({ attempt: -1 }).select({ attempt: 1 }).lean();
    const job = { userId, profileVersion, reason, attempt: (top?.attempt ?? 0) + 1, correlationId: requestId };
    const jobId = planJobId(job);
    try {
      await PlanRun.create({ jobId, userId, profileVersion, attempt: job.attempt, reason: job.reason, status: 'queued', correlationId: requestId });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) throw alreadyPreparing();
      throw err;
    }
    try {
      await deps.producer.add(planGenerationJob, job);
    } catch {
      await PlanRun.updateOne({ jobId }, { $set: { status: 'failed', errorCode: 'enqueue_failed', message: 'Please try again in a moment.' } });
      throw unavailable();
    }
    deps.logger.info({ requestId, jobId, reason }, 'plan regeneration queued');
    return toResponse(userId, await latestRun(userId));
  }

  /**
   * A ready plan made by another provider (e.g. the mock) is replaced once per day.
   * Failed photos alone never trigger this: a whole new plan costs far more than
   * the per-dish photo the app falls back to.
   */
  const isOutdated = (run: PlanRunDoc) =>
    !!deps.provider && deps.provider !== 'mock' && run.status === 'ready' && run.provider !== deps.provider;

  async function refreshOutdated(userId: string, run: PlanRunDoc, requestId: string): Promise<boolean> {
    try {
      const claimed = await deps.redis.set(`ai:plan-refresh:${run.jobId}`, requestId, 'EX', DAY_MS / 1000, 'NX');
      if (claimed !== 'OK') return false;
      await queueRegeneration(userId, requestId, 'plan_refresh');
      return true;
    } catch (err) {
      deps.logger.warn({ requestId, errName: (err as Error).name }, 'outdated plan refresh skipped');
      return false;
    }
  }

  return {
    async getStatus(userId: string, requestId = 'plan-status') {
      const run = await latestRun(userId);
      if (run && isOutdated(run) && (await refreshOutdated(userId, run, requestId))) {
        return toResponse(userId, await latestRun(userId));
      }
      return toResponse(userId, run);
    },

    /** A meal photo owned by the caller. Unknown ids and other users' images are the same 404. */
    async getImage(userId: string, imageId: string) {
      const notFound = new AppError(404, 'NOT_FOUND', 'Image not found.');
      if (!/^[a-f0-9]{24}$/.test(imageId)) throw notFound;
      // Not lean: hydration casts the stored binary to a Buffer.
      const image = await PlanImage.findOne({ _id: imageId, userId }).select({ data: 1, mimeType: 1 });
      if (!image) throw notFound;
      return { data: Buffer.from(image.data), mimeType: image.mimeType };
    },

    /** Queues a new plan for the caller's current profile version. One request per user at a time. */
    async regenerate(userId: string, requestId: string) {
      if (!deps.provider) throw new AppError(503, 'AI_UNAVAILABLE', 'AI plans are turned off on this server.');
      const lockKey = `ai:regenerate-lock:${userId}`;
      let locked: string | null;
      try {
        locked = await deps.redis.set(lockKey, requestId, 'PX', REGENERATE_LOCK_MS, 'NX');
      } catch {
        throw unavailable();
      }
      if (locked !== 'OK') throw alreadyPreparing();
      try {
        return await queueRegeneration(userId, requestId);
      } finally {
        await deps.redis.del(lockKey).catch(() => {});
      }
    },
  };
}
export type PlanService = ReturnType<typeof createPlanService>;
