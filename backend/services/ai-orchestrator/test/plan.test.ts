import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { PlanStatusResponseSchema, ROUTES, planJobId, type PlanGenerationJob } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER } from '@fitzen/backend-shared';
import { UnrecoverableError } from '@fitzen/backend-shared/queue';
import { waitFor } from '../../../test-support/helpers';
import { FAILURE_MESSAGES } from '../src/planProcessor';
import { NOT_ELIGIBLE, NOTICES } from '../src/planWorkflow';
import { MockProvider, type LlmProvider } from '../src/providers';
import { createAiHarness, type AiHarness } from './harness';

const meta = (attemptsMade = 0, maxAttempts = 3) => ({ id: 'x', attemptsMade, maxAttempts });
const onboardingJob = (userId: string): PlanGenerationJob => ({ userId, profileVersion: 1, reason: 'onboarding_completed', attempt: 0 });

describe('plan processor (mock provider, real profile-service context)', () => {
  let h: AiHarness;
  beforeAll(async () => {
    h = await createAiHarness();
  });
  afterAll(async () => {
    await h?.close();
  });

  it('builds a validated plan with code-calculated numbers', async () => {
    const userId = h.newUserId();
    const profile = await h.onboard(userId, { diet: 'vegetarian', allergies: ['peanuts'], workoutFrequency: '3_4_days', sessionDurationMin: 45 });
    await expect(h.processPlanJob(onboardingJob(userId), meta())).resolves.toEqual({ status: 'ready' });

    const run = await h.models.PlanRun.findOne({ jobId: planJobId(onboardingJob(userId)) }).lean();
    expect(run?.status).toBe('ready');
    expect(run?.provider).toBe('mock');
    expect(run?.contextProfileVersion).toBe(1);
    const nutrition = run!.nutrition as { dailyCalories: number; mealBudgets: { kcal: number }[]; splitVersion: string };
    expect(nutrition.dailyCalories).toBe(profile.targets.calories);
    expect(nutrition.mealBudgets.reduce((s, b) => s + b.kcal, 0)).toBe(profile.targets.calories);
    expect(nutrition.splitVersion).toBe('meal-split-v1');
    const workout = run!.workout as { sessionsPerWeek: number; sessions: unknown[]; sessionDurationMin: number };
    expect(workout.sessions).toHaveLength(workout.sessionsPerWeek);
    expect(workout.sessionDurationMin).toBe(45);
    expect(run?.notices).toEqual(expect.arrayContaining([NOTICES.general, NOTICES.demo]));
  });

  it('is idempotent: a redelivered job does not create or regenerate a second plan', async () => {
    const userId = h.newUserId();
    await h.onboard(userId);
    await h.processPlanJob(onboardingJob(userId), meta());
    const first = await h.models.PlanRun.findOne({ userId }).lean();
    await expect(h.processPlanJob(onboardingJob(userId), meta())).resolves.toEqual({ skipped: 'ready' });
    expect(await h.models.PlanRun.countDocuments({ userId })).toBe(1);
    const again = await h.models.PlanRun.findOne({ userId }).lean();
    expect(again?.updatedAt.getTime()).toBe(first?.updatedAt.getTime());
  });

  it('skips an older job once a newer request exists', async () => {
    const userId = h.newUserId();
    await h.onboard(userId);
    await h.processPlanJob({ ...onboardingJob(userId), reason: 'user_requested', attempt: 1 }, meta());
    await expect(h.processPlanJob(onboardingJob(userId), meta())).resolves.toEqual({ skipped: 'superseded' });
    expect((await h.models.PlanRun.findOne({ jobId: planJobId(onboardingJob(userId)) }).lean())?.status).toBe('superseded');
  });

  it('does not generate plans for minors or pregnancy, and makes no provider call', async () => {
    let calls = 0;
    const counting = await createAiHarness({
      provider: new MockProvider(() => {
        calls += 1;
        return {};
      }),
    });
    try {
      const minor = counting.newUserId();
      const birth = new Date();
      birth.setUTCFullYear(birth.getUTCFullYear() - 16);
      await counting.onboard(minor, { birthDate: birth.toISOString().slice(0, 10), targetWeightKg: 70, fitnessGoal: 'keep_fit' });
      await expect(counting.processPlanJob(onboardingJob(minor), meta())).resolves.toEqual({ status: 'not_eligible' });
      expect((await counting.models.PlanRun.findOne({ userId: minor }).lean())?.message).toBe(NOT_ELIGIBLE.minor);

      const pregnant = counting.newUserId();
      await counting.onboard(pregnant, { healthDataConsent: true, healthConditions: ['pregnancy'] });
      await counting.processPlanJob(onboardingJob(pregnant), meta());
      expect((await counting.models.PlanRun.findOne({ userId: pregnant }).lean())?.message).toBe(NOT_ELIGIBLE.pregnancy);
      expect(calls).toBe(0);
    } finally {
      await counting.close();
    }
  });

  it('skips the meal plan for eating-disorder history but still plans workouts', async () => {
    const userId = h.newUserId();
    await h.onboard(userId, { healthDataConsent: true, healthConditions: ['eating_disorder_history'] });
    await h.processPlanJob(onboardingJob(userId), meta());
    const run = await h.models.PlanRun.findOne({ userId }).lean();
    expect(run?.status).toBe('ready');
    expect(run?.nutrition).toBeNull();
    expect(run?.workout).not.toBeNull();
    expect(run?.notices).toContain(NOTICES.noMealPlan);
  });

  it('fails permanently when the profile does not exist', async () => {
    const userId = h.newUserId();
    await expect(h.processPlanJob(onboardingJob(userId), meta())).rejects.toBeInstanceOf(UnrecoverableError);
    const run = await h.models.PlanRun.findOne({ userId }).lean();
    expect(run).toMatchObject({ status: 'failed', errorCode: 'profile_not_found', message: FAILURE_MESSAGES.profile });
  });
});

describe('plan processor failure handling', () => {
  it('rejects unsafe model output, retries, then records a safe failure', async () => {
    const unsafe = new MockProvider((req) =>
      req.task === 'nutrition'
        ? {
            summary: 'A day of meals.',
            meals: ['breakfast', 'lunch', 'dinner', 'snack'].map((slot) => ({
              slot,
              title: 'Peanut noodles',
              description: 'Noodles with peanut sauce.',
              keyIngredients: ['peanuts', 'noodles'],
            })),
            tips: [],
          }
        : {},
    );
    const h = await createAiHarness({ provider: unsafe });
    try {
      const userId = h.newUserId();
      await h.onboard(userId, { allergies: ['peanuts'] });
      await expect(h.processPlanJob(onboardingJob(userId), meta(0, 2))).rejects.toMatchObject({ kind: 'invalid_output' });
      expect((await h.models.PlanRun.findOne({ userId }).lean())?.status).toBe('queued');
      await expect(h.processPlanJob(onboardingJob(userId), meta(1, 2))).rejects.toMatchObject({ kind: 'invalid_output' });
      const run = await h.models.PlanRun.findOne({ userId }).lean();
      expect(run).toMatchObject({ status: 'failed', errorCode: 'provider_invalid_output', message: FAILURE_MESSAGES.generic, deliveries: 2 });
      expect(run?.nutrition).toBeNull();
      expect(h.logs.text()).toContain('allergen:peanuts');
      expect(h.logs.text()).not.toContain('Peanut noodles');
    } finally {
      await h.close();
    }
  });

  it('stops at the daily token budget without retrying', async () => {
    const h = await createAiHarness({ budget: { userDailyTokens: 1_000 } });
    try {
      const userId = h.newUserId();
      await h.onboard(userId);
      await expect(h.processPlanJob(onboardingJob(userId), meta())).rejects.toBeInstanceOf(UnrecoverableError);
      expect(await h.models.PlanRun.findOne({ userId }).lean()).toMatchObject({ status: 'failed', message: FAILURE_MESSAGES.budget });
    } finally {
      await h.close();
    }
  });
});

describe('plan API (through the internal gateway contract)', () => {
  let h: AiHarness;
  beforeAll(async () => {
    h = await createAiHarness({ maxRegenerationsPerDay: 2 });
    h.startWorker();
  });
  afterAll(async () => {
    await h?.close();
  });

  const getPlan = async (userId: string) =>
    request(h.app).get(ROUTES.ai.plan).set(INTERNAL_AUTH_HEADER, await h.internal(userId));
  const regenerate = async (userId: string) =>
    request(h.app).post(ROUTES.ai.regeneratePlan).set(INTERNAL_AUTH_HEADER, await h.internal(userId)).send({ userId: 'ignored' });

  it('rejects calls without a gateway token or user', async () => {
    expect((await request(h.app).get(ROUTES.ai.plan)).status).toBe(401);
    expect((await request(h.app).get(ROUTES.ai.plan).set(INTERNAL_AUTH_HEADER, await h.internal())).status).toBe(401);
  });

  it('reports none, queues on request, and the worker delivers a ready plan', async () => {
    const userId = h.newUserId();
    await h.onboard(userId);
    const none = await getPlan(userId);
    expect(none.status).toBe(200);
    expect(PlanStatusResponseSchema.parse(none.body)).toMatchObject({ status: 'none', canRegenerate: true });

    const queued = await regenerate(userId);
    expect(queued.status).toBe(202);
    expect(['queued', 'generating', 'ready']).toContain(queued.body.status);

    const ready = await waitFor(async () => {
      const res = await getPlan(userId);
      return res.body.status === 'ready' ? res.body : null;
    }, 20_000);
    const parsed = PlanStatusResponseSchema.parse(ready);
    expect(parsed.provider).toBe('mock');
    expect(parsed.profileVersion).toBe(1);
    expect(parsed.plan?.nutrition?.meals).toHaveLength(4);
    expect(parsed.plan?.notices).toContain(NOTICES.demo);
  });

  it('regenerates from the latest profile version after an edit', async () => {
    const userId = h.newUserId();
    await h.onboard(userId);
    await h.processPlanJob(onboardingJob(userId), meta());
    expect((await getPlan(userId)).body.profileVersion).toBe(1);
    expect((await h.patchProfile(userId, { weightKg: 66 })).status).toBe(200);
    expect((await regenerate(userId)).status).toBe(202);
    const updated = await waitFor(async () => {
      const res = await getPlan(userId);
      return res.body.status === 'ready' && res.body.profileVersion === 2 ? res.body : null;
    }, 20_000);
    expect(updated.profileVersion).toBe(2);
  });

  it('keeps users isolated', async () => {
    const alice = h.newUserId();
    const bob = h.newUserId();
    await h.onboard(alice);
    await h.onboard(bob, { diet: 'vegan' });
    await h.processPlanJob(onboardingJob(alice), meta());
    expect((await getPlan(alice)).body.status).toBe('ready');
    expect((await getPlan(bob)).body.status).toBe('none');
    // Bob's request body cannot target Alice.
    const res = await request(h.app)
      .post(ROUTES.ai.regeneratePlan)
      .set(INTERNAL_AUTH_HEADER, await h.internal(bob))
      .send({ userId: alice });
    expect(res.status).toBe(202);
    expect(await h.models.PlanRun.countDocuments({ userId: alice })).toBe(1);
  });

  it('returns 404 for regeneration before onboarding', async () => {
    const res = await regenerate(h.newUserId());
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('PROFILE_NOT_FOUND');
  });
});

describe('plan API request limits (jobs processed explicitly)', () => {
  it('replaces a ready plan from another provider once, without using the daily limit', async () => {
    const mock = new MockProvider();
    const live: LlmProvider = { name: 'groq', model: 'test', generateStructured: (req) => mock.generateStructured(req) };
    const h = await createAiHarness({ provider: live, maxRegenerationsPerDay: 1 });
    try {
      const userId = h.newUserId();
      await h.onboard(userId);
      await h.processPlanJob(onboardingJob(userId), meta());
      await h.models.PlanRun.updateOne({ userId }, { $set: { provider: 'mock' } });
      const status = async () => request(h.app).get(ROUTES.ai.plan).set(INTERNAL_AUTH_HEADER, await h.internal(userId));

      expect(['queued', 'generating']).toContain((await status()).body.status);
      const [job] = await h.producer.queue.getJobs(['waiting', 'delayed'], 0, 0);
      expect(job!.data).toMatchObject({ userId, reason: 'plan_refresh' });
      await h.processPlanJob(job!.data as PlanGenerationJob, meta());
      await job!.remove();

      const fresh = (await status()).body;
      expect(fresh).toMatchObject({ status: 'ready', provider: 'groq', canRegenerate: true });
      expect(await h.models.PlanRun.countDocuments({ userId })).toBe(2);

      // Failed photos alone never regenerate the plan.
      await h.models.PlanRun.updateMany({ userId }, { $set: { imageStatus: 'failed' } });
      expect((await status()).body.status).toBe('ready');
      expect(await h.models.PlanRun.countDocuments({ userId })).toBe(2);
    } finally {
      await h.close();
    }
  });

  it('blocks a second request while one is active, and enforces the daily limit', async () => {
    const h = await createAiHarness({ maxRegenerationsPerDay: 2 });
    try {
      const userId = h.newUserId();
      await h.onboard(userId);
      const regenerate = async () =>
        request(h.app).post(ROUTES.ai.regeneratePlan).set(INTERNAL_AUTH_HEADER, await h.internal(userId));
      const processQueued = async () => {
        const [job] = await h.producer.queue.getJobs(['waiting', 'delayed'], 0, 0);
        await h.processPlanJob(job!.data as PlanGenerationJob, meta());
        await job!.remove();
      };

      const [a, b] = await Promise.all([regenerate(), regenerate()]);
      expect([a.status, b.status].sort()).toEqual([202, 409]);
      expect((await regenerate()).status).toBe(409);
      await processQueued();

      expect((await regenerate()).status).toBe(202);
      await processQueued();
      const limited = await regenerate();
      expect(limited.status).toBe(429);
      expect(limited.body.error.code).toBe('RATE_LIMITED');
      const status = await request(h.app).get(ROUTES.ai.plan).set(INTERNAL_AUTH_HEADER, await h.internal(userId));
      expect(status.body).toMatchObject({ status: 'ready', canRegenerate: false });
    } finally {
      await h.close();
    }
  });
});

describe('plan API with AI disabled', () => {
  it('reports unavailable and refuses regeneration', async () => {
    const h = await createAiHarness({ provider: null });
    try {
      const userId = h.newUserId();
      await h.onboard(userId);
      const status = await request(h.app).get(ROUTES.ai.plan).set(INTERNAL_AUTH_HEADER, await h.internal(userId));
      expect(status.body).toMatchObject({ status: 'unavailable', canRegenerate: false });
      const regen = await request(h.app).post(ROUTES.ai.regeneratePlan).set(INTERNAL_AUTH_HEADER, await h.internal(userId));
      expect(regen.status).toBe(503);
      expect(regen.body.error.code).toBe('AI_UNAVAILABLE');
    } finally {
      await h.close();
    }
  });
});
