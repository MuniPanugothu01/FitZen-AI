import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomBytes } from 'node:crypto';
import { ROUTES, postPath } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER } from '@fitzen/backend-shared';
import { fakeCloudinary, type FakeCloudinary } from '../../../test-support/fakeCloudinary';
import { createSocialHarness, type SocialHarness } from './harness';

let h: SocialHarness;
let cloud: FakeCloudinary;
beforeAll(async () => {
  cloud = fakeCloudinary();
  h = await createSocialHarness({ SOCIAL_POSTS_PER_DAY: '20' }, { media: cloud });
});
afterAll(async () => {
  await h?.close();
});
beforeEach(() => {
  cloud.failures.upload = null;
  cloud.failures.deliver = null;
  cloud.failures.destroy = null;
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(3_000), Buffer.from([0xff, 0xd9])]);
const photoPost = { text: 'Leg day', photo: { mimeType: 'image/jpeg', data: JPEG.toString('base64') } };
const key = () => randomBytes(12).toString('hex');
const as = async (userId: string | undefined) => ({ [INTERNAL_AUTH_HEADER]: await h.internal(userId) });
const assets = () => h.conn.model('MediaAsset');

async function member(name: string) {
  const userId = h.newUserId();
  await request(h.app).put(ROUTES.social.me).set(await as(userId)).send({ displayName: name });
  return userId;
}
const createPost = async (userId: string, body: unknown) =>
  request(h.app).post(ROUTES.social.posts).set(await as(userId)).set('idempotency-key', key()).send(body as object);
const binary = (r: request.Request) =>
  r.buffer(true).parse((res, done) => {
    const chunks: Buffer[] = [];
    res.on('data', (c: Buffer) => chunks.push(c));
    res.on('end', () => done(null, Buffer.concat(chunks)));
  });

describe('post photos on Cloudinary', () => {
  it('stores the photo in Cloudinary and serves it only to the author and followers', async () => {
    const alice = await member('Alice');
    const follower = await member('Follower');
    const stranger = await member('Stranger');
    await request(h.app).put(`/v1/social/follows/${alice}`).set(await as(follower));

    const post = await createPost(alice, photoPost);
    expect(post.status, JSON.stringify(post.body)).toBe(201);
    const asset = await assets().findOne({ entityId: post.body.id }).lean<Record<string, unknown>>();
    expect(asset).toMatchObject({ ownerId: alice, kind: 'post_image', status: 'active' });
    expect(String(asset!.publicId)).toMatch(/^fitzen-test\/posts\/images\/[0-9a-f-]{36}$/);
    expect(await h.models.PostPhoto.countDocuments({ postId: post.body.id })).toBe(0);

    for (const viewer of [alice, follower]) {
      const photo = await binary(request(h.app).get(post.body.photoUrl).set(await as(viewer)));
      expect(photo.status).toBe(200);
      expect(Buffer.compare(photo.body as Buffer, JPEG)).toBe(0);
    }
    const denied = await request(h.app).get(post.body.photoUrl).set(await as(stranger));
    expect(denied.status).toBe(404);
  });

  it('deletes the photo with the post, and only the author can do that', async () => {
    const alice = await member('Alice');
    const bob = await member('Bob');
    const post = await createPost(alice, photoPost);
    const publicId = (await assets().findOne({ entityId: post.body.id }).lean<{ publicId: string }>())!.publicId;

    expect((await request(h.app).delete(postPath(post.body.id)).set(await as(bob))).status).toBe(404);
    expect(cloud.assets.has(publicId)).toBe(true);

    expect((await request(h.app).delete(postPath(post.body.id)).set(await as(alice))).status).toBe(204);
    expect(cloud.assets.has(publicId)).toBe(false);
    expect((await assets().findOne({ publicId }).lean<{ status: string }>())!.status).toBe('deleted');
  });

  it('does not create the post when the upload fails', async () => {
    const alice = await member('Alice');
    cloud.failures.upload = 503;
    const res = await createPost(alice, photoPost);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
    expect(await h.models.Post.countDocuments({ authorId: alice })).toBe(0);
  });

  it('rejects non-images before uploading', async () => {
    const alice = await member('Alice');
    const before = cloud.calls.length;
    const res = await createPost(alice, { text: 'x', photo: { mimeType: 'image/jpeg', data: Buffer.from('MZ\x90\x00 executable').toString('base64') } });
    expect(res.status).toBe(400);
    expect(cloud.calls.length).toBe(before);
  });
});
