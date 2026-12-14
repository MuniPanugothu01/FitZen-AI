import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomBytes } from 'node:crypto';
import { AVATAR_MAX_BYTES, ROUTES } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER } from '@fitzen/backend-shared';
import { validPayload } from '../../../../packages/contracts/test/fixtures';
import { createProfileHarness, type ProfileHarness } from './harness';

let h: ProfileHarness;
beforeAll(async () => {
  h = await createProfileHarness();
});
afterAll(async () => {
  await h?.close();
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(2_000), Buffer.from([0xff, 0xd9])]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), randomBytes(500)]);

async function as(userId: string | undefined) {
  return { [INTERNAL_AUTH_HEADER]: await h.internal(userId) };
}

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

describe('profile photo', () => {
  it('starts without a photo', async () => {
    const userId = await onboard();
    const me = await request(h.app).get(ROUTES.profile.me).set(await as(userId));
    expect(me.body.profile.avatarUrl).toBeNull();
    const photo = await request(h.app).get(ROUTES.profile.avatar).set(await as(userId));
    expect(photo.status).toBe(404);
  });

  it('stores a JPEG, versions the URL and serves the exact bytes back to the owner', async () => {
    const userId = await onboard();
    const before = await request(h.app).get(ROUTES.profile.me).set(await as(userId));

    const res = await upload(userId, { mimeType: 'image/jpeg', data: JPEG.toString('base64') });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.profile.avatarUrl).toBe('/v1/profile/avatar?v=1');
    // A photo change must not invalidate an in-progress Edit Profile form.
    expect(res.body.profile.version).toBe(before.body.profile.version);

    const photo = await request(h.app)
      .get(res.body.profile.avatarUrl)
      .set(await as(userId))
      .buffer(true)
      .parse((r, done) => {
        const chunks: Buffer[] = [];
        r.on('data', (c: Buffer) => chunks.push(c));
        r.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(photo.status).toBe(200);
    expect(photo.headers['content-type']).toBe('image/jpeg');
    expect(photo.headers['cache-control']).toContain('private');
    expect(Buffer.compare(photo.body as Buffer, JPEG)).toBe(0);

    const again = await upload(userId, { mimeType: 'image/png', data: PNG.toString('base64') });
    expect(again.body.profile.avatarUrl).toBe('/v1/profile/avatar?v=2');
    const me = await request(h.app).get(ROUTES.profile.me).set(await as(userId));
    expect(me.body.profile.avatarUrl).toBe('/v1/profile/avatar?v=2');
  });

  it("never serves or overwrites another user's photo", async () => {
    const alice = await onboard();
    const bob = await onboard();
    await upload(alice, { mimeType: 'image/jpeg', data: JPEG.toString('base64') });
    const bobPhoto = await request(h.app).get(ROUTES.profile.avatar).set(await as(bob));
    expect(bobPhoto.status).toBe(404);

    const spoof = await upload(bob, { mimeType: 'image/png', data: PNG.toString('base64'), userId: alice });
    expect(spoof.status).toBe(400);
    const stored = await h.models.Avatar.findOne({ userId: alice });
    expect(stored?.mimeType).toBe('image/jpeg');
  });

  it('rejects files whose bytes do not match the declared type', async () => {
    const userId = await onboard();
    const html = Buffer.from('<html><script>alert(1)</script></html>').toString('base64');
    for (const body of [
      { mimeType: 'image/jpeg', data: html },
      { mimeType: 'image/png', data: JPEG.toString('base64') },
      { mimeType: 'image/gif', data: JPEG.toString('base64') },
      { mimeType: 'image/jpeg', data: 'not base64!' },
    ]) {
      const res = await upload(userId, body);
      expect(res.status, body.mimeType).toBe(400);
    }
    expect(await h.models.Avatar.countDocuments({ userId })).toBe(0);
  });

  it('rejects oversized photos', async () => {
    const userId = await onboard();
    const big = Buffer.concat([JPEG.subarray(0, 4), Buffer.alloc(AVATAR_MAX_BYTES + 10)]);
    const res = await upload(userId, { mimeType: 'image/jpeg', data: big.toString('base64') });
    expect([400, 413]).toContain(res.status);
  });

  it('requires a profile and an authenticated user', async () => {
    const noProfile = await upload(h.newUserId(), { mimeType: 'image/jpeg', data: JPEG.toString('base64') });
    expect(noProfile.status).toBe(404);
    const anonymous = await upload(undefined, { mimeType: 'image/jpeg', data: JPEG.toString('base64') });
    expect(anonymous.status).toBe(401);
  });

  it('keeps the photo when other profile fields are edited', async () => {
    const userId = await onboard();
    await upload(userId, { mimeType: 'image/jpeg', data: JPEG.toString('base64') });
    const res = await request(h.app).patch(ROUTES.profile.me).set(await as(userId)).send({ displayName: 'Renamed' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.profile.avatarUrl).toBe('/v1/profile/avatar?v=1');
  });
});
