import type { NutritionPlan, PlanImageStatus, PlanImagesJob } from '@fitzen/contracts';
import type { Logger } from '@fitzen/backend-shared';
import type { ImageBudget } from './budget';
import { IMAGE_PROMPT_VERSION, mealImagePrompt, mealSearchQuery } from './images/prompt';
import type { ImageProvider } from './images/types';
import type { AiModels, PlanRunDoc } from './models';
import type { JobMeta } from './planProcessor';
import { ProviderError } from './providers/types';

export type ImageProcessorDeps = {
  models: AiModels;
  provider: ImageProvider | null;
  budget: ImageBudget;
  logger: Logger;
};

/**
 * Generates one photo per meal of a ready plan. Idempotent per (run, slot):
 * slots that already have an image are skipped, so a retried job only fills
 * the gaps. Image failures never affect the plan itself; the app keeps its
 * default photos for any slot without an image.
 */
export function createImageProcessor(deps: ImageProcessorDeps) {
  const { PlanRun, PlanImage } = deps.models;

  const setStatus = (runJobId: string, imageStatus: PlanImageStatus) =>
    PlanRun.updateOne({ jobId: runJobId }, { $set: { imageStatus } });

  return async function processImagesJob(data: PlanImagesJob, meta: JobMeta) {
    const { runJobId, userId } = data;
    const requestId = data.correlationId ?? runJobId;
    const log = { runJobId, delivery: meta.attemptsMade + 1 };

    const run = await PlanRun.findOne({ jobId: runJobId, userId }).lean<PlanRunDoc>();
    const nutrition = (run?.nutrition as NutritionPlan | null | undefined) ?? null;
    if (!run || run.status !== 'ready' || !nutrition) {
      deps.logger.info(log, 'image job has no ready meal plan; skipping');
      return { skipped: 'no_plan' };
    }
    if (!deps.provider) {
      await setStatus(runJobId, 'disabled');
      return { skipped: 'disabled' };
    }
    if (await PlanRun.exists({ userId, attempt: { $gt: run.attempt } })) {
      await setStatus(runJobId, 'failed');
      deps.logger.info(log, 'image job superseded by a newer plan');
      return { skipped: 'superseded' };
    }

    const done = new Set(
      (await PlanImage.find({ runJobId }).select({ slot: 1 }).lean()).map((image) => image.slot as string),
    );
    let retryLater: ProviderError | null = null;
    for (const meal of nutrition.meals) {
      if (done.has(meal.slot)) continue;
      try {
        await deps.budget.reserve(userId);
        const image = await deps.provider.generate({ prompt: mealImagePrompt(meal), query: mealSearchQuery(meal), requestId });
        await PlanImage.updateOne(
          { runJobId, slot: meal.slot },
          {
            $setOnInsert: {
              runJobId,
              userId,
              slot: meal.slot,
              mimeType: image.mimeType,
              data: image.data,
              bytes: image.data.length,
              provider: deps.provider.name,
              model: image.model,
              promptVersion: IMAGE_PROMPT_VERSION,
            },
          },
          { upsert: true },
        );
        done.add(meal.slot);
      } catch (err) {
        const error = err instanceof ProviderError ? err : new ProviderError('unavailable', 'Image step failed');
        deps.logger.warn({ ...log, slot: meal.slot, kind: error.kind, status: error.status }, 'meal image failed');
        if (error.kind === 'budget_exceeded' || error.kind === 'auth') break;
        if (error.retryable) {
          retryLater = error;
          if (error.kind === 'rate_limited') break;
        }
      }
    }

    const final = meta.attemptsMade + 1 >= meta.maxAttempts;
    if (retryLater && !final) {
      await setStatus(runJobId, 'pending');
      throw retryLater;
    }
    const total = nutrition.meals.length;
    const status: PlanImageStatus = done.size === total ? 'ready' : done.size > 0 ? 'partial' : 'failed';
    await setStatus(runJobId, status);
    deps.logger.info({ ...log, provider: deps.provider.name, images: done.size, total }, 'meal images finished');
    return { status };
  };
}
