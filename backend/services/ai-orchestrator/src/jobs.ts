import {
  AI_PLAN_QUEUE,
  PLAN_IMAGES_JOB_NAME,
  PLAN_IMAGES_JOB_OPTIONS,
  PLAN_JOB_NAME,
  PLAN_JOB_OPTIONS,
  PlanGenerationJobSchema,
  PlanImagesJobSchema,
  planImagesJobId,
  planJobId,
} from '@fitzen/contracts';
import { defineJob } from '@fitzen/backend-shared/queue';

/** Same queue, name, id and retry policy as the profile-service relay. */
export const planGenerationJob = defineJob({
  queue: AI_PLAN_QUEUE,
  name: PLAN_JOB_NAME,
  schema: PlanGenerationJobSchema,
  jobId: planJobId,
  options: { ...PLAN_JOB_OPTIONS, backoff: { ...PLAN_JOB_OPTIONS.backoff } },
});

/** Queued by the plan processor once a run is ready; one job per run. */
export const planImagesJob = defineJob({
  queue: AI_PLAN_QUEUE,
  name: PLAN_IMAGES_JOB_NAME,
  schema: PlanImagesJobSchema,
  jobId: planImagesJobId,
  options: { ...PLAN_IMAGES_JOB_OPTIONS, backoff: { ...PLAN_IMAGES_JOB_OPTIONS.backoff } },
});
