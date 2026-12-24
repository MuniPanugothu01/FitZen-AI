import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomBytes } from 'node:crypto';
import { ONBOARDING_FIELDS, ROUTES } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER } from '@fitzen/backend-shared';
import { validPayload } from '../../../../packages/contracts/test/fixtures';
import { FIXED_NOW, createProfileHarness, type ProfileHarness } from './harness';

let h: ProfileHarness;
beforeAll(async () => {
  h = await createProfileHarness();
});
afterAll(async () => {
  await h?.close();
});

const key = () => randomBytes(16).toString('hex');

async function call(
  method: 'get' | 'put' | 'patch',
  path: string,
  userId: string | undefined,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  let req = request(h.app)[method](path).set(INTERNAL_AUTH_HEADER, await h.internal(userId)).set(headers);
  if (body !== undefined) req = req.send(body as object);
  return req;
}

async function expectStatus(pending: Promise<request.Response>, status: number) {
  const res = await pending;
  expect(res.status, JSON.stringify(res.body)).toBe(status);
  return res;
}

const submit = (userId: string, body: unknown, idempotencyKey = key()) =>
  call('put', ROUTES.onboarding.submit, userId, body, { 'idempotency-key': idempotencyKey });

describe('internal authentication and ownership', () => {
  it('rejects requests that did not come through the gateway', async () => {
    const res = await request(h.app).get(ROUTES.profile.me);
    expect(res.status).toBe(401);
    const wrongAudience = await request(h.app)
      .get(ROUTES.profile.me)
      .set(INTERNAL_AUTH_HEADER, await h.internal(h.newUserId(), 'auth-service'));
    expect(wrongAudience.status).toBe(401);
  });

  it('requires an authenticated user', async () => {
    const res = await call('get', ROUTES.profile.me, undefined);
    expect(res.status).toBe(401);
  });

  it("never returns another user's profile or draft (IDOR)", async () => {
    const alice = h.newUserId();
    const bob = h.newUserId();
    await expectStatus(submit(alice, validPayload()), 201);
    await expectStatus(call('get', ROUTES.profile.me, bob), 404);
    const status = await expectStatus(call('get', ROUTES.onboarding.status, bob), 200);
    expect(status.body.completed).toBe(false);

    const carol = h.newUserId();
    await expectStatus(call('put', ROUTES.onboarding.draft, carol, { schemaVersion: 1, displayName: 'Carol' }), 200);
    const bobDraft = await expectStatus(call('get', ROUTES.onboarding.draft, bob), 200);
    expect(bobDraft.body.draft).toBeNull();
  });

  it('ignores user ids supplied in the body (mass assignment)', async () => {
    const res = await submit(h.newUserId(), { ...validPayload(), userId: h.newUserId() });
    expect(res.status).toBe(400);
    for (const field of ['version', 'targets', 'onboardingCompletedAt', 'isMinor']) {
      const r = await submit(h.newUserId(), { ...validPayload(), [field]: 1 });
      expect(r.status, field).toBe(400);
    }
  });
});

describe('onboarding submission', () => {
  it('creates the profile, encrypts health data and calculates targets', async () => {
    const userId = h.newUserId();
    const payload = validPayload({
      healthDataConsent: true,
      healthConditions: ['diabetes'],
      injuries: ['knee'],
    });
    const res = await expectStatus(submit(userId, payload), 201);
    expect(res.body.profile).toMatchObject({
      userId,
      displayName: payload.displayName,
      healthConditions: ['diabetes'],
      injuries: ['knee'],
      ageYears: 31,
      isMinor: false,
      version: 1,
    });
    expect(res.body.targets).toMatchObject({ method: 'mifflin_st_jeor', methodVersion: 2 });
    expect(res.body.targets.calories).toBeGreaterThan(1200);

    const raw = await h.conn.db!.collection('profiles').findOne({ userId });
    expect(JSON.stringify(raw)).not.toContain('diabetes');
    expect(JSON.stringify(raw)).not.toContain('knee');
    expect(raw?.healthEnc).toMatch(/^v1:/);

    const fetched = await expectStatus(call('get', ROUTES.profile.me, userId), 200);
    expect(fetched.body.profile.healthConditions).toEqual(['diabetes']);
  });

  it('records the consent decision', async () => {
    const userId = h.newUserId();
    await expectStatus(submit(userId, validPayload({ healthDataConsent: true, healthConditions: ['thyroid'] })), 201);
    const events = await h.models.ConsentEvent.find({ userId }).lean();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ granted: true, source: 'onboarding', kind: 'health_data' });
  });

  it('is idempotent for retries with the same key', async () => {
    const userId = h.newUserId();
    const k = key();
    const first = await expectStatus(submit(userId, validPayload(), k), 201);
    const retry = await expectStatus(submit(userId, validPayload(), k), 201);
    expect(retry.headers['idempotent-replayed']).toBe('true');
    expect(retry.body.profile.version).toBe(first.body.profile.version);
    expect(await h.models.Profile.countDocuments({ userId })).toBe(1);
  });

  it('rejects the same key with a different body', async () => {
    const userId = h.newUserId();
    const k = key();
    await expectStatus(submit(userId, validPayload(), k), 201);
    const res = await submit(userId, validPayload({ weightKg: 71 }), k);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('requires a valid idempotency key', async () => {
    const userId = h.newUserId();
    expect((await call('put', ROUTES.onboarding.submit, userId, validPayload())).status).toBe(400);
    expect((await submit(userId, validPayload(), 'short')).status).toBe(400);
  });

  it('handles concurrent duplicate submissions without creating two profiles', async () => {
    const userId = h.newUserId();
    const k = key();
    const results = await Promise.all([submit(userId, validPayload(), k), submit(userId, validPayload(), k)]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses.every((s) => s === 201 || s === 409)).toBe(true);
    expect(statuses).toContain(201);
    expect(await h.models.Profile.countDocuments({ userId })).toBe(1);
  });

  it.each(ONBOARDING_FIELDS)('rejects a payload missing %s', async (field) => {
    const body: Record<string, unknown> = { ...validPayload() };
    delete body[field];
    const res = await submit(h.newUserId(), body);
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d: { path: string }) => d.path)).toContain(field);
  });

  it.each([
    ['fitnessGoal', 'get_huge'],
    ['gender', 'robot'],
    ['activityLevel', 'extreme'],
    ['diet', 'carnivore'],
    ['workoutFrequency', '7_days'],
    ['sessionDurationMin', 20],
    ['activities', ['skydiving']],
    ['language', 'xx'],
    ['unitSystem', 'cubits'],
    ['country', 'India'],
    ['heightCm', 20],
    ['weightKg', 1000],
  ])('rejects invalid %s', async (field, value) => {
    const res = await submit(h.newUserId(), { ...validPayload(), [field]: value });
    expect(res.status).toBe(400);
  });

  it('rejects NoSQL operators', async () => {
    const res = await submit(h.newUserId(), { ...validPayload(), fitnessGoal: { $ne: null } });
    expect(res.status).toBe(400);
  });

  it('rejects a target weight that contradicts the goal', async () => {
    const res = await submit(h.newUserId(), validPayload({ fitnessGoal: 'lose_weight', weightKg: 70, targetWeightKg: 75 }));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].path).toBe('targetWeightKg');
  });

  it('requires consent for health conditions', async () => {
    const res = await submit(h.newUserId(), validPayload({ healthDataConsent: false, healthConditions: ['diabetes'] }));
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('HEALTH_CONSENT_REQUIRED');
  });

  it('blocks users under 13', async () => {
    const res = await submit(h.newUserId(), validPayload({ birthDate: '2015-01-01' }));
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('AGE_NOT_ALLOWED');
  });

  it('rejects future birth dates and unknown timezones', async () => {
    expect((await submit(h.newUserId(), validPayload({ birthDate: '2027-01-01' }))).status).toBe(400);
    expect((await submit(h.newUserId(), validPayload({ timezone: 'Mars/Olympus' }))).status).toBe(400);
  });

  it('flags minors and limits their calorie deficit', async () => {
    const res = await expectStatus(submit(h.newUserId(), validPayload({ birthDate: '2011-06-01' })), 201);
    expect(res.body.profile.isMinor).toBe(true);
    expect(res.body.targets.restrictions).toContain('minor_deficit_limited');
    expect(res.body.targets.goalAdjustmentKcal).toBeGreaterThan(-500);
  });
});

describe('onboarding status and drafts', () => {
  it('does not treat a profile record without a completion timestamp as onboarded', async () => {
    const userId = h.newUserId();
    await h.conn.collection('profiles').insertOne({ userId });

    const status = await expectStatus(call('get', ROUTES.onboarding.status, userId), 200);
    expect(status.body).toMatchObject({ completed: false, completedAt: null });
  });

  it('tracks draft and completion state', async () => {
    const userId = h.newUserId();
    let status = await expectStatus(call('get', ROUTES.onboarding.status, userId), 200);
    expect(status.body).toEqual({ completed: false, completedAt: null, hasDraft: false, draftUpdatedAt: null });

    await expectStatus(call('put', ROUTES.onboarding.draft, userId, { schemaVersion: 1, lastStep: 'height', heightCm: 170 }), 200);
    status = await expectStatus(call('get', ROUTES.onboarding.status, userId), 200);
    expect(status.body.hasDraft).toBe(true);

    const draft = await expectStatus(call('get', ROUTES.onboarding.draft, userId), 200);
    expect(draft.body.draft).toMatchObject({ lastStep: 'height', heightCm: 170 });

    await expectStatus(submit(userId, validPayload()), 201);
    status = await expectStatus(call('get', ROUTES.onboarding.status, userId), 200);
    expect(status.body.completed).toBe(true);
    expect(status.body.hasDraft).toBe(false);
    expect((await call('put', ROUTES.onboarding.draft, userId, { schemaVersion: 1 })).status).toBe(409);
  });

  it('drops health fields from drafts without consent and encrypts drafts', async () => {
    const userId = h.newUserId();
    const res = await expectStatus(call('put', ROUTES.onboarding.draft, userId, {
      schemaVersion: 1,
      healthConditions: ['pcos'],
      injuries: ['back'],
      healthDataConsent: false,
    }), 200);
    expect(res.body.draft.healthConditions).toBeUndefined();
    const raw = await h.conn.db!.collection('onboarding_drafts').findOne({ userId });
    expect(JSON.stringify(raw)).not.toContain('pcos');
  });

  it('validates drafts strictly', async () => {
    const res = await call('put', ROUTES.onboarding.draft, h.newUserId(), { schemaVersion: 1, fitnessGoal: 'nope' });
    expect(res.status).toBe(400);
    const extra = await call('put', ROUTES.onboarding.draft, h.newUserId(), { schemaVersion: 1, userId: 'x' });
    expect(extra.status).toBe(400);
  });
});

describe('profile updates', () => {
  it('updates fields, recalculates targets and bumps the version', async () => {
    const userId = h.newUserId();
    const created = await expectStatus(submit(userId, validPayload()), 201);
    const res = await expectStatus(call('patch', ROUTES.profile.me, userId, { weightKg: 68 }), 200);
    expect(res.body.profile.weightKg).toBe(68);
    expect(res.body.profile.version).toBe(created.body.profile.version + 1);
    expect(res.body.targets.bmrKcal).toBeLessThan(created.body.targets.bmrKcal);
  });

  it('re-validates the merged profile', async () => {
    const userId = h.newUserId();
    await expectStatus(submit(userId, validPayload({ fitnessGoal: 'lose_weight', weightKg: 70, targetWeightKg: 62 })), 201);
    const res = await call('patch', ROUTES.profile.me, userId, { targetWeightKg: 80 });
    expect(res.status).toBe(400);
    expect((await call('patch', ROUTES.profile.me, userId, {})).status).toBe(400);
    expect((await call('patch', ROUTES.profile.me, userId, { userId: 'x' })).status).toBe(400);
  });

  it('erases health data when consent is withdrawn', async () => {
    const userId = h.newUserId();
    await expectStatus(submit(userId, validPayload({ healthDataConsent: true, healthConditions: ['hypertension'], injuries: ['back'] })), 201);
    const res = await expectStatus(call('patch', ROUTES.profile.me, userId, { healthDataConsent: false }), 200);
    expect(res.body.profile.healthConditions).toEqual([]);
    expect(res.body.profile.injuries).toEqual([]);
    const events = await h.models.ConsentEvent.find({ userId }).sort({ createdAt: 1 }).lean();
    expect(events.map((e) => e.granted)).toEqual([true, false]);

    const again = await call('patch', ROUTES.profile.me, userId, { healthConditions: ['diabetes'] });
    expect(again.status).toBe(422);
  });

  it('stores the inputs targets were calculated from', async () => {
    const userId = h.newUserId();
    await expectStatus(submit(userId, validPayload({ weightKg: 70 })), 201);
    const res = await expectStatus(call('patch', ROUTES.profile.me, userId, { weightKg: 69 }), 200);
    expect(res.body.targets.inputs).toMatchObject({ weightKg: 69, ageYears: 31, isMinor: false, healthConditionsConsidered: false });
    expect(res.body.targets.calculatedAt).toBe(FIXED_NOW.toISOString());
  });

  it('recalculates stale targets on read (missing snapshot or a birthday since)', async () => {
    const userId = h.newUserId();
    await expectStatus(submit(userId, validPayload()), 201);
    await h.models.Profile.updateOne(
      { userId },
      { $unset: { 'targets.inputs': 1 }, $set: { 'targets.calories': 1 } },
    );
    const res = await expectStatus(call('get', ROUTES.profile.me, userId), 200);
    expect(res.body.targets.inputs.ageYears).toBe(31);
    expect(res.body.targets.calories).toBeGreaterThan(1200);
    const raw = await h.models.Profile.findOne({ userId }).lean();
    expect((raw?.targets as { calories: number }).calories).toBe(res.body.targets.calories);

    await h.models.Profile.updateOne({ userId }, { $set: { 'targets.inputs.ageYears': 30 } });
    const again = await expectStatus(call('get', ROUTES.profile.me, userId), 200);
    expect(again.body.targets.inputs.ageYears).toBe(31);
    expect(again.body.profile.version).toBe(res.body.profile.version);
  });

  it('rejects a concurrent update that lost the race', async () => {
    const userId = h.newUserId();
    await expectStatus(submit(userId, validPayload()), 201);
    const results = await Promise.all([
      call('patch', ROUTES.profile.me, userId, { weightKg: 66 }),
      call('patch', ROUTES.profile.me, userId, { weightKg: 67 }),
    ]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses[0]).toBe(200);
    expect([200, 409]).toContain(statuses[1]);
  });

  it('rejects an edit based on a stale version (If-Match)', async () => {
    const userId = h.newUserId();
    const created = await expectStatus(submit(userId, validPayload()), 201);
    const v = String(created.body.profile.version);
    await expectStatus(call('patch', ROUTES.profile.me, userId, { weightKg: 66 }, { 'if-match': v }), 200);
    const stale = await call('patch', ROUTES.profile.me, userId, { weightKg: 65 }, { 'if-match': v });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('CONFLICT');
    expect((await call('patch', ROUTES.profile.me, userId, { weightKg: 65 }, { 'if-match': 'abc' })).status).toBe(400);
  });

  it("cannot update another user's profile", async () => {
    const alice = h.newUserId();
    const bob = h.newUserId();
    await expectStatus(submit(alice, validPayload({ weightKg: 70 })), 201);
    await expectStatus(call('patch', ROUTES.profile.me, bob, { weightKg: 50 }), 404);
    const aliceView = await expectStatus(call('get', ROUTES.profile.me, alice), 200);
    expect(aliceView.body.profile.weightKg).toBe(70);
  });

  it('returns 404 before onboarding is complete', async () => {
    const res = await call('patch', ROUTES.profile.me, h.newUserId(), { weightKg: 70 });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('PROFILE_NOT_FOUND');
  });
});

describe('logging', () => {
  it('never logs health information', async () => {
    const userId = h.newUserId();
    await expectStatus(submit(userId, validPayload({ healthDataConsent: true, healthConditions: ['eating_disorder_history'], injuries: ['wrist'] })), 201);
    const logs = h.logs.text();
    expect(logs).not.toContain('eating_disorder_history');
    expect(logs).not.toContain('wrist');
  });
});
