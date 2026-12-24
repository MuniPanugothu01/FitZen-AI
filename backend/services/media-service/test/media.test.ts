import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { INTERNAL_AUTH_HEADER, SERVICE_AUTH_HEADER } from '@fitzen/backend-shared';
import { INTERNAL_ROUTES, ROUTES } from '@fitzen/contracts';
import { fakeCloudinary, type FakeCloudinary } from '../../../test-support/fakeCloudinary';
import { loadConfig } from '../src/config';
import { createMediaHarness, type MediaHarness } from './harness';

const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 1)]);
const mp4 = Buffer.concat([Buffer.from('\x00\x00\x00\x18ftypisom', 'latin1'), Buffer.alloc(32, 2)]);

let cloud: FakeCloudinary;
let h: MediaHarness;

beforeEach(async () => {
  cloud = fakeCloudinary();
  h = await createMediaHarness({}, { media: cloud });
});

afterEach(async () => {
  await h.close();
});

async function auth(userId: string) {
  return { [INTERNAL_AUTH_HEADER]: await h.internal(userId) };
}

async function putToCloud(intent: { uploadUrl: string; apiKey: string; timestamp: number; signature: string; publicId: string; type: string; eager: string; overwrite: string }, bytes: Buffer, mime: string) {
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(bytes)], { type: mime }), 'upload');
  form.set('api_key', intent.apiKey);
  form.set('timestamp', String(intent.timestamp));
  form.set('signature', intent.signature);
  form.set('public_id', intent.publicId);
  form.set('type', intent.type);
  form.set('eager', intent.eager);
  form.set('overwrite', intent.overwrite);
  return cloud.fetchImpl(intent.uploadUrl, { method: 'POST', body: form });
}

async function upload(userId: string, category: string, bytes = jpeg, mimeType = 'image/jpeg', extra: Record<string, unknown> = {}) {
  const intentRes = await request(h.app)
    .post(ROUTES.media.uploadIntents)
    .set(await auth(userId))
    .send({ category, mimeType, fileSize: bytes.length, ...extra });
  expect(intentRes.status, JSON.stringify(intentRes.body)).toBe(201);
  const uploaded = await putToCloud(intentRes.body, bytes, mimeType);
  expect(uploaded.status).toBe(200);
  const confirm = await request(h.app).post(ROUTES.media.confirmUpload).set(await auth(userId)).send({ mediaId: intentRes.body.mediaId });
  return { intent: intentRes.body, confirm };
}

describe('media library', () => {
  it('rejects missing internal credentials', async () => {
    const res = await request(h.app).post(ROUTES.media.uploadIntents).send({ category: 'meal_image', mimeType: 'image/jpeg', fileSize: 20 });
    expect(res.status).toBe(401);
  });

  it('creates a signed upload intent without exposing the API secret', async () => {
    const userId = h.newUserId();
    const res = await request(h.app)
      .post(ROUTES.media.uploadIntents)
      .set(await auth(userId))
      .send({ category: 'progress_image', mimeType: 'image/jpeg', fileSize: jpeg.length, purpose: 'front' });
    expect(res.status).toBe(201);
    expect(res.body.signature).toMatch(/^[a-f0-9]{40}$/);
    expect(res.body.publicId).toMatch(/^fitzen-test\/progress\/images\//);
    expect(JSON.stringify(res.body)).not.toContain(cloud.config.apiSecret);
    expect(h.logs.text()).not.toContain(cloud.config.apiSecret);
    expect(h.logs.text()).not.toContain(res.body.signature);
  });

  it('rejects invalid types and oversized files before signing', async () => {
    const userId = h.newUserId();
    const badType = await request(h.app)
      .post(ROUTES.media.uploadIntents)
      .set(await auth(userId))
      .send({ category: 'meal_image', mimeType: 'video/mp4', fileSize: 20 });
    expect(badType.status).toBe(400);
    const huge = await request(h.app)
      .post(ROUTES.media.uploadIntents)
      .set(await auth(userId))
      .send({ category: 'meal_image', mimeType: 'image/jpeg', fileSize: 20_000_000 });
    expect(huge.status).toBe(413);
  });

  it('confirms a direct upload and serves a short-lived delivery URL to the owner', async () => {
    const userId = h.newUserId();
    const { confirm } = await upload(userId, 'meal_image');
    expect(confirm.status, JSON.stringify(confirm.body)).toBe(200);
    expect(confirm.body.uploadStatus).toBe('active');
    expect(confirm.body.delivery.url).toContain('/authenticated/s--');
    expect(Date.parse(confirm.body.delivery.expiresAt)).toBeGreaterThan(Date.now());
    expect(Date.parse(confirm.body.delivery.expiresAt)).toBeLessThanOrEqual(Date.now() + 5 * 60 * 1000 + 1000);

    const access = await request(h.app).get(ROUTES.media.access.replace(':mediaId', confirm.body.mediaId)).set(await auth(userId));
    expect(access.status).toBe(200);
    expect(access.body.url).toContain('res.cloudinary.com');
  });

  it('is idempotent when the same upload is confirmed twice', async () => {
    const userId = h.newUserId();
    const { intent, confirm } = await upload(userId, 'fitness_image');
    const again = await request(h.app).post(ROUTES.media.confirmUpload).set(await auth(userId)).send({ mediaId: intent.mediaId });
    expect(again.status).toBe(200);
    expect(again.body.mediaId).toBe(confirm.body.mediaId);
    expect(await h.models.Media.countDocuments({ userId, status: 'active' })).toBe(1);
  });

  it('rejects an invalid Cloudinary signature and an unverified confirmation', async () => {
    const userId = h.newUserId();
    const intent = await request(h.app)
      .post(ROUTES.media.uploadIntents)
      .set(await auth(userId))
      .send({ category: 'meal_image', mimeType: 'image/jpeg', fileSize: jpeg.length });
    const uploaded = await putToCloud({ ...intent.body, signature: '0'.repeat(40) }, jpeg, 'image/jpeg');
    expect(uploaded.status).toBe(401);
    const confirm = await request(h.app).post(ROUTES.media.confirmUpload).set(await auth(userId)).send({ mediaId: intent.body.mediaId });
    expect(confirm.status).toBe(400);
  });

  it('prevents another user from reading or deleting media', async () => {
    const owner = h.newUserId();
    const other = h.newUserId();
    const { confirm } = await upload(owner, 'progress_image', jpeg, 'image/jpeg', { purpose: 'front' });
    const id = confirm.body.mediaId;
    expect((await request(h.app).get(ROUTES.media.item.replace(':mediaId', id)).set(await auth(other))).status).toBe(404);
    expect((await request(h.app).get(ROUTES.media.access.replace(':mediaId', id)).set(await auth(other))).status).toBe(404);
    expect((await request(h.app).delete(ROUTES.media.item.replace(':mediaId', id)).set(await auth(other))).status).toBe(404);
    expect((await request(h.app).get(ROUTES.media.item.replace(':mediaId', id)).set(await auth(owner))).status).toBe(200);
  });

  it('paginates the owner library', async () => {
    const userId = h.newUserId();
    await upload(userId, 'meal_image');
    await upload(userId, 'meal_image');
    await upload(userId, 'meal_image');
    const first = await request(h.app).get(`${ROUTES.media.list}?limit=2`).set(await auth(userId));
    expect(first.status).toBe(200);
    expect(first.body.items).toHaveLength(2);
    expect(first.body.nextCursor).toBeTruthy();
    const second = await request(h.app).get(`${ROUTES.media.list}?limit=2&cursor=${encodeURIComponent(first.body.nextCursor)}`).set(await auth(userId));
    expect(second.body.items).toHaveLength(1);
    expect(second.body.nextCursor).toBeNull();
  });

  it('deletes owned media and keeps metadata retryable when Cloudinary fails', async () => {
    const userId = h.newUserId();
    const { confirm } = await upload(userId, 'workout_image');
    cloud.failures.destroy = 500;
    const failed = await request(h.app).delete(ROUTES.media.item.replace(':mediaId', confirm.body.mediaId)).set(await auth(userId));
    expect(failed.status).toBe(503);
    expect((await h.models.Media.findById(confirm.body.mediaId).lean())?.status).toBe('delete_pending');
    cloud.failures.destroy = null;
    const { createMediaService } = await import('../src/mediaService');
    const { createCloudinaryClient, mediaRootFolder, parseEnv, MediaEnvSchema } = await import('@fitzen/backend-shared');
    const service = createMediaService({
      models: h.models,
      client: createCloudinaryClient({ ...cloud.config, fetchImpl: cloud.fetchImpl }),
      rootFolder: mediaRootFolder(parseEnv(MediaEnvSchema, { NODE_ENV: 'test', ...cloud.env })),
      storageQuotaBytes: h.config.MEDIA_USER_STORAGE_BYTES,
      logger: h.logs.logger,
    });
    expect((await service.sweep()).deleted).toBe(1);
    expect((await h.models.Media.findById(confirm.body.mediaId).lean())?.status).toBe('deleted');
  });

  it('maps Cloudinary lookup failures without leaking provider details', async () => {
    const userId = h.newUserId();
    const intent = await request(h.app)
      .post(ROUTES.media.uploadIntents)
      .set(await auth(userId))
      .send({ category: 'meal_image', mimeType: 'image/jpeg', fileSize: jpeg.length });
    await putToCloud(intent.body, jpeg, 'image/jpeg');
    cloud.failures.resource = 500;
    const confirm = await request(h.app).post(ROUTES.media.confirmUpload).set(await auth(userId)).send({ mediaId: intent.body.mediaId });
    expect(confirm.status).toBe(503);
    expect(JSON.stringify(confirm.body)).not.toContain('provider error detail');
  });

  it('confirms a workout video within the duration limit', async () => {
    const userId = h.newUserId();
    const { confirm } = await upload(userId, 'workout_video', mp4, 'video/mp4', { durationSec: 5 });
    expect(confirm.status, JSON.stringify(confirm.body)).toBe(200);
    expect(confirm.body.durationSec).toBe(5);
  });

  it('lets the AI orchestrator read only task-scoped meal or workout media', async () => {
    const userId = h.newUserId();
    const meal = await upload(userId, 'meal_image');
    const progress = await upload(userId, 'progress_image');
    const mealPath = INTERNAL_ROUTES.media.access.replace(':userId', userId).replace(':mediaId', meal.confirm.body.mediaId);
    const progressPath = INTERNAL_ROUTES.media.access.replace(':userId', userId).replace(':mediaId', progress.confirm.body.mediaId);
    const ok = await request(h.app).get(mealPath).set(SERVICE_AUTH_HEADER, await h.serviceToken(userId));
    expect(ok.status).toBe(200);
    expect(ok.body.url).toContain('authenticated');
    expect((await request(h.app).get(progressPath).set(SERVICE_AUTH_HEADER, await h.serviceToken(userId))).status).toBe(404);
    expect((await request(h.app).get(mealPath).set(SERVICE_AUTH_HEADER, await h.serviceToken(h.newUserId()))).status).toBe(403);
  });
});

describe('media configuration', () => {
  it('refuses production startup without Cloudinary credentials and names variables only', () => {
    expect(() =>
      loadConfig({
        NODE_ENV: 'production',
        MEDIA_MONGO_URI: 'mongodb://127.0.0.1:27017',
        INTERNAL_AUTH_SECRET: 'a'.repeat(32),
        MEDIA_ACCESS_SECRET: 'b'.repeat(32),
      } as NodeJS.ProcessEnv),
    ).toThrow(/CLOUDINARY_CLOUD_NAME/);
  });

  it('returns a configuration error when Cloudinary is missing in tests', async () => {
    const bare = await createMediaHarness();
    const userId = bare.newUserId();
    const res = await request(bare.app)
      .post(ROUTES.media.uploadIntents)
      .set(INTERNAL_AUTH_HEADER, await bare.internal(userId))
      .send({ category: 'meal_image', mimeType: 'image/jpeg', fileSize: 20 });
    expect(res.status).toBe(503);
    await bare.close();
  });
});
