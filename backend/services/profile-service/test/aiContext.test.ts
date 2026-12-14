import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomBytes } from 'node:crypto';
import { AiUserContextSchema, INTERNAL_ROUTES, ROUTES, planJobId, type PlanGenerationJob } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER, SERVICE_AUTH_HEADER } from '@fitzen/backend-shared';
import type { QueueProducer } from '@fitzen/backend-shared/queue';
import { validPayload } from '../../../../packages/contracts/test/fixtures';
import { relayPendingPlanRequests } from '../src/planRequestRelay';
import { createProfileHarness, type ProfileHarness } from './harness';

let h: ProfileHarness;
beforeAll(async () => {
  h = await createProfileHarness();
});
afterAll(async () => {
  await h?.close();
});

const contextPath = (userId: string) => `${INTERNAL_ROUTES.profile.aiContext.replace(':userId', userId)}?purpose=plan_generation`;

async function onboard(userId: string, overrides: Parameters<typeof validPayload>[0] = {}) {
  const res = await request(h.app)
    .put(ROUTES.onboarding.submit)
    .set(INTERNAL_AUTH_HEADER, await h.internal(userId))
    .set('idempotency-key', randomBytes(16).toString('hex'))
    .send(validPayload(overrides));
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body;
}

describe('internal AI context route', () => {
  it('requires a service token from the orchestrator, for that exact user and scope', async () => {
    const alice = h.newUserId();
    const bob = h.newUserId();
    await onboard(alice);

    expect((await request(h.app).get(contextPath(alice))).status).toBe(401);
    // A gateway token (different secret and issuer) is not accepted.
    const gatewayToken = await request(h.app).get(contextPath(alice)).set(SERVICE_AUTH_HEADER, await h.internal(alice));
    expect(gatewayToken.status).toBe(401);
    const wrongSecret = await request(h.app)
      .get(contextPath(alice))
      .set(SERVICE_AUTH_HEADER, await h.service(alice, { secret: 'z'.repeat(48) }));
    expect(wrongSecret.status).toBe(401);
    const wrongIssuer = await request(h.app)
      .get(contextPath(alice))
      .set(SERVICE_AUTH_HEADER, await h.service(alice, { issuer: 'fitzen-gateway' }));
    expect(wrongIssuer.status).toBe(401);
    const wrongScope = await request(h.app)
      .get(contextPath(alice))
      .set(SERVICE_AUTH_HEADER, await h.service(alice, { scope: 'profile:write' }));
    expect(wrongScope.status).toBe(403);
    // Token for Bob cannot read Alice.
    const otherUser = await request(h.app).get(contextPath(alice)).set(SERVICE_AUTH_HEADER, await h.service(bob));
    expect(otherUser.status).toBe(403);
  });

  it('is not reachable with the gateway credentials used by the app', async () => {
    const alice = h.newUserId();
    await onboard(alice);
    const res = await request(h.app).get(contextPath(alice)).set(INTERNAL_AUTH_HEADER, await h.internal(alice));
    expect(res.status).toBe(401);
  });

  it('returns a minimal context with coarse health flags only when consented', async () => {
    const alice = h.newUserId();
    await onboard(alice, {
      healthDataConsent: true,
      healthConditions: ['diabetes', 'pregnancy'],
      injuries: ['knee'],
      allergies: ['peanuts'],
      allergiesOther: 'kiwi',
    });
    const res = await request(h.app).get(contextPath(alice)).set(SERVICE_AUTH_HEADER, await h.service(alice));
    expect(res.status).toBe(200);
    const ctx = AiUserContextSchema.parse(res.body);
    expect(ctx.healthFlags.sort()).toEqual(['cardiometabolic', 'pregnancy']);
    expect(ctx.injuries).toEqual(['knee']);
    expect(ctx.allergies).toEqual(['peanuts']);
    expect(ctx.hasOtherAllergies).toBe(true);
    const raw = JSON.stringify(res.body);
    for (const leaked of ['birthDate', 'displayName', 'diabetes', 'kiwi', 'heightCm', 'weightKg', 'country', 'timezone']) {
      expect(raw, leaked).not.toContain(leaked);
    }

    const bob = h.newUserId();
    await onboard(bob, { healthDataConsent: false, healthConditions: ['none'], injuries: ['none'] });
    const bobCtx = await request(h.app).get(contextPath(bob)).set(SERVICE_AUTH_HEADER, await h.service(bob));
    expect(bobCtx.body.healthFlags).toEqual([]);
    expect(bobCtx.body.injuries).toEqual([]);
  });

  it('rejects unknown purposes and missing profiles', async () => {
    const alice = h.newUserId();
    await onboard(alice);
    const bad = await request(h.app)
      .get(contextPath(alice).replace('plan_generation', 'chat'))
      .set(SERVICE_AUTH_HEADER, await h.service(alice));
    expect(bad.status).toBe(400);
    const nobody = h.newUserId();
    const missing = await request(h.app).get(contextPath(nobody)).set(SERVICE_AUTH_HEADER, await h.service(nobody));
    expect(missing.status).toBe(404);
  });
});

describe('plan request outbox and relay', () => {
  const fakeProducer = () => {
    const ids = new Set<string>();
    const jobs: PlanGenerationJob[] = [];
    let failNext = false;
    const producer = {
      async add(_def: unknown, data: PlanGenerationJob) {
        if (failNext) {
          failNext = false;
          throw new Error('redis down');
        }
        const id = planJobId(data);
        if (!ids.has(id)) jobs.push(data);
        ids.add(id);
      },
    } as unknown as QueueProducer;
    return { producer, jobs, failOnce: () => (failNext = true) };
  };

  it('records a plan request with the profile write and publishes it exactly once', async () => {
    const userId = h.newUserId();
    await onboard(userId);
    const doc = await h.models.Profile.findOne({ userId }).lean();
    expect(doc?.planRequest).toMatchObject({ profileVersion: 1, reason: 'onboarding_completed', status: 'pending' });

    const fake = fakeProducer();
    await relayPendingPlanRequests({ models: h.models, producer: fake.producer, logger: h.logs.logger, batch: 500 });
    await relayPendingPlanRequests({ models: h.models, producer: fake.producer, logger: h.logs.logger, batch: 500 });
    const mine = fake.jobs.filter((j) => j.userId === userId);
    expect(mine).toEqual([{ userId, profileVersion: 1, reason: 'onboarding_completed', attempt: 0 }]);
    const after = await h.models.Profile.findOne({ userId }).lean();
    expect(after?.planRequest?.status).toBe('enqueued');
  });

  it('keeps the request pending when publishing fails, then retries', async () => {
    const userId = h.newUserId();
    await onboard(userId);
    await h.models.Profile.updateMany({ userId: { $ne: userId }, 'planRequest.status': 'pending' }, { $set: { 'planRequest.status': 'enqueued' } });
    const fake = fakeProducer();
    fake.failOnce();
    await relayPendingPlanRequests({ models: h.models, producer: fake.producer, logger: h.logs.logger });
    expect((await h.models.Profile.findOne({ userId }).lean())?.planRequest?.status).toBe('pending');
    await relayPendingPlanRequests({ models: h.models, producer: fake.producer, logger: h.logs.logger });
    expect((await h.models.Profile.findOne({ userId }).lean())?.planRequest?.status).toBe('enqueued');
    expect(fake.jobs.filter((j) => j.userId === userId)).toHaveLength(1);
  });

  it('does not request a new plan for profile edits', async () => {
    const userId = h.newUserId();
    await onboard(userId);
    await h.models.Profile.updateOne({ userId }, { $set: { 'planRequest.status': 'enqueued' } });
    await request(h.app)
      .patch(ROUTES.profile.me)
      .set(INTERNAL_AUTH_HEADER, await h.internal(userId))
      .send({ weightKg: 68 });
    const doc = await h.models.Profile.findOne({ userId }).lean();
    expect(doc?.planRequest).toMatchObject({ profileVersion: 1, status: 'enqueued' });
  });
});
