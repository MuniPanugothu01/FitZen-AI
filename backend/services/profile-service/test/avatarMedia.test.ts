import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { randomBytes } from 'node:crypto';
import { AVATAR_MAX_BYTES, ROUTES } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER, MEDIA_KINDS } from '@fitzen/backend-shared';
import { validPayload } from '../../../../packages/contracts/test/fixtures';
import { fakeCloudinary, type FakeCloudinary } from '../../../test-support/fakeCloudinary';
import { createProfileHarness, type ProfileHarness } from './harness';

let h: ProfileHarness;
let cloud: FakeCloudinary;
beforeAll(async () => {
  cloud = fakeCloudinary();
  h = await createProfileHarness({ media: cloud });
});
afterAll(async () => {
  await h?.close();
});
beforeEach(() => {
  cloud.failures.upload = null;
  cloud.failures.destroy = null;
  cloud.failures.deliver = null;
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(2_000), Buffer.from([0xff, 0xd9])]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), randomBytes(500)]);
const jpegBody = { mimeType: 'image/jpeg', data: JPEG.toString('base64') };

const assets = () => h.conn.model('MediaAsset');
const as = async (userId: string | undefined) => ({ [INTERNAL_AUTH_HEADER]: await h.internal(userId) });

async function onboard() {
  const userId = h.newUserId();
  const res = await request(h.app)
    .put(ROUTES.onboarding.submit)
    .set(await as(userId))
    .set('idempotency-key', randomBytes(16).toString('hex'))
    .send(validPayload());
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return userId;
}

const upload = async (userId: string | undefined, body: unknown) =>
  request(h.app).put(ROUTES.profile.avatar).set(await as(userId)).send(body as object);
const fetchPhoto = async (userId: string) =>
  request(h.app)
    .get(ROUTES.profile.avatar)
    .set(await as(userId))
    .buffer(true)
    .parse((r, done) => {
      const chunks: Buffer[] = [];
      r.on('data', (c: Buffer) => chunks.push(c));
      r.on('end', () => done(null, Buffer.concat(chunks)));
    });

describe('profile photo on Cloudinary', () => {
  it('stores the file under a server-chosen id, keeps only metadata in MongoDB and serves it through a signed URL', async () => {
    const userId = await onboard();
    const res = await upload(userId, jpegBody);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.profile.avatarUrl).toBe('/v1/profile/avatar?v=1');

    const asset = await assets().findOne({ ownerId: userId }).lean<Record<string, unknown>>();
    expect(asset).toMatchObject({
      kind: 'profile_avatar',
      entityId: userId,
      status: 'active',
      resourceType: 'image',
      deliveryType: 'authenticated',
      format: 'jpg',
      bytes: JPEG.length,
    });
    expect(String(asset!.publicId)).toMatch(/^fitzen-test\/users\/profiles\/[0-9a-f-]{36}$/);
    expect(cloud.assets.get(String(asset!.publicId))?.eager).toEqual(Object.values(MEDIA_KINDS.profile_avatar.variants).map((v) => v.transformation));
    expect(await h.models.Avatar.countDocuments({ userId })).toBe(0);

    const photo = await fetchPhoto(userId);
    expect(photo.status).toBe(200);
    expect(photo.headers['content-type']).toBe('image/jpeg');
    expect(Buffer.compare(photo.body as Buffer, JPEG)).toBe(0);
  });

  it('deletes the previous file when the photo is replaced', async () => {
    const userId = await onboard();
    await upload(userId, jpegBody);
    const first = await assets().findOne({ ownerId: userId }).lean<{ publicId: string }>();
    const again = await upload(userId, { mimeType: 'image/png', data: PNG.toString('base64') });
    expect(again.body.profile.avatarUrl).toBe('/v1/profile/avatar?v=2');

    expect(cloud.assets.has(first!.publicId)).toBe(false);
    expect(await assets().countDocuments({ ownerId: userId, status: 'active' })).toBe(1);
    expect((await assets().findOne({ publicId: first!.publicId }).lean<{ status: string }>())!.status).toBe('deleted');
  });

  it("never serves, replaces or deletes another user's photo", async () => {
    const alice = await onboard();
    const bob = await onboard();
    await upload(alice, jpegBody);
    const alicePhoto = await assets().findOne({ ownerId: alice }).lean<{ publicId: string }>();

    expect((await fetchPhoto(bob)).status).toBe(404);
    const spoof = await upload(bob, { ...jpegBody, userId: alice });
    expect(spoof.status).toBe(400);
    const removed = await request(h.app).delete(ROUTES.profile.avatar).set(await as(bob));
    expect(removed.status).toBe(200);

    expect(cloud.assets.has(alicePhoto!.publicId)).toBe(true);
    expect((await fetchPhoto(alice)).status).toBe(200);
  });

  it('rejects files by their bytes before anything is uploaded', async () => {
    const userId = await onboard();
    const uploadsBefore = cloud.calls.filter((c) => c.action === 'upload').length;
    const html = Buffer.from('<html><script>alert(1)</script></html>').toString('base64');
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>').toString('base64');
    for (const body of [
      { mimeType: 'image/jpeg', data: html },
      { mimeType: 'image/png', data: svg },
      { mimeType: 'image/png', data: JPEG.toString('base64') },
      { mimeType: 'image/svg+xml', data: svg },
    ]) {
      expect((await upload(userId, body)).status, body.mimeType).toBe(400);
    }
    const big = Buffer.concat([JPEG.subarray(0, 4), Buffer.alloc(AVATAR_MAX_BYTES + 10)]);
    expect([400, 413]).toContain((await upload(userId, { mimeType: 'image/jpeg', data: big.toString('base64') })).status);
    expect(cloud.calls.filter((c) => c.action === 'upload').length).toBe(uploadsBefore);
    expect(await assets().countDocuments({ ownerId: userId })).toBe(0);
  });

  it('requires an authenticated user with a profile', async () => {
    expect((await upload(undefined, jpegBody)).status).toBe(401);
    expect((await upload(h.newUserId(), jpegBody)).status).toBe(404);
    expect((await request(h.app).delete(ROUTES.profile.avatar).set(await as(undefined))).status).toBe(401);
  });

  it('reports a provider failure without leaking details and cleans up any partial upload', async () => {
    const userId = await onboard();
    for (const failure of [500, 'timeout', 'network'] as const) {
      cloud.failures.upload = failure;
      const res = await upload(userId, jpegBody);
      expect(res.status, String(failure)).toBe(503);
      expect(res.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
      expect(JSON.stringify(res.body)).not.toMatch(/provider error detail|cloudinary|stack/i);
    }
    cloud.failures.upload = null;
    const me = await request(h.app).get(ROUTES.profile.me).set(await as(userId));
    expect(me.body.profile.avatarUrl).toBeNull();
    expect(await assets().countDocuments({ ownerId: userId, status: 'delete_pending' })).toBe(3);

    const swept = await h.media!.manager.sweep();
    expect(swept.failed).toBe(0);
    expect(await assets().countDocuments({ ownerId: userId, status: 'deleted' })).toBe(3);
  });

  it('maps a provider rate limit to 429', async () => {
    const userId = await onboard();
    cloud.failures.upload = 420;
    const res = await upload(userId, jpegBody);
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  it('deletes the uploaded file when the profile update fails afterwards', async () => {
    const userId = await onboard();
    const spy = vi.spyOn(h.models.Profile, 'findOneAndUpdate').mockRejectedValueOnce(new Error('simulated database outage'));
    const res = await upload(userId, jpegBody);
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('simulated database outage');
    const asset = await assets().findOne({ ownerId: userId }).lean<{ publicId: string; status: string }>();
    expect(asset!.status).toBe('deleted');
    expect(cloud.assets.has(asset!.publicId)).toBe(false);
  });

  it('removes the photo; later uploads get a fresh URL', async () => {
    const userId = await onboard();
    await upload(userId, jpegBody);
    const publicId = (await assets().findOne({ ownerId: userId }).lean<{ publicId: string }>())!.publicId;

    const removed = await request(h.app).delete(ROUTES.profile.avatar).set(await as(userId));
    expect(removed.status).toBe(200);
    expect(removed.body.profile.avatarUrl).toBeNull();
    expect(cloud.assets.has(publicId)).toBe(false);
    expect((await fetchPhoto(userId)).status).toBe(404);

    const again = await upload(userId, jpegBody);
    expect(again.body.profile.avatarUrl).toBe('/v1/profile/avatar?v=3');
  });

  it('returns 503 when delivery fails', async () => {
    const userId = await onboard();
    await upload(userId, jpegBody);
    cloud.failures.deliver = 502;
    const res = await fetchPhoto(userId);
    expect(res.status).toBe(503);
  });

  it('still serves photos stored in MongoDB before Cloudinary', async () => {
    const userId = await onboard();
    await h.models.Avatar.create({ userId, mimeType: 'image/png', bytes: PNG.length, data: PNG });
    await h.models.Profile.updateOne({ userId }, { $set: { avatarVersion: 1 } });
    const photo = await fetchPhoto(userId);
    expect(photo.status).toBe(200);
    expect(Buffer.compare(photo.body as Buffer, PNG)).toBe(0);
  });

  it('enforces the daily upload quota per user', async () => {
    const userId = await onboard();
    for (let i = 0; i < MEDIA_KINDS.profile_avatar.dailyQuota; i += 1) {
      expect((await upload(userId, jpegBody)).status).toBe(200);
    }
    const res = await upload(userId, jpegBody);
    expect(res.status).toBe(429);
    expect(await assets().countDocuments({ ownerId: userId, status: 'active' })).toBe(1);
  });

  it('never logs credentials, signatures or provider error bodies', async () => {
    const text = h.logs.text();
    expect(text).not.toContain(cloud.config.apiSecret);
    expect(text).not.toContain(Buffer.from(`${cloud.config.apiKey}:${cloud.config.apiSecret}`).toString('base64'));
    expect(text).not.toMatch(/s--[A-Za-z0-9_-]{8}--/);
    expect(text).not.toContain('provider error detail');
    expect(text).toContain('"event":"media.upload.completed"');
  });
});
