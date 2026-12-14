import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomBytes } from 'node:crypto';
import { POST_PHOTO_MAX_BYTES, ROUTES, postCommentsPath, postLikePath, postPath } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER } from '@fitzen/backend-shared';
import { createSocialHarness, type SocialHarness } from './harness';

let h: SocialHarness;
beforeAll(async () => {
  h = await createSocialHarness({ SOCIAL_POSTS_PER_DAY: '5' });
});
afterAll(async () => {
  await h?.close();
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(3_000), Buffer.from([0xff, 0xd9])]);
const key = () => randomBytes(12).toString('hex');
const followPath = (userId: string) => `/v1/social/follows/${userId}`;

async function as(userId: string | undefined) {
  return { [INTERNAL_AUTH_HEADER]: await h.internal(userId) };
}

async function member(name: string) {
  const userId = h.newUserId();
  const res = await request(h.app).put(ROUTES.social.me).set(await as(userId)).send({ displayName: name });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return userId;
}

async function createPost(userId: string, body: unknown, idempotencyKey = key()) {
  return request(h.app).post(ROUTES.social.posts).set(await as(userId)).set('idempotency-key', idempotencyKey).send(body as object);
}

const binary = (r: request.Request) =>
  r.buffer(true).parse((res, done) => {
    const chunks: Buffer[] = [];
    res.on('data', (c: Buffer) => chunks.push(c));
    res.on('end', () => done(null, Buffer.concat(chunks)));
  });

describe('authentication', () => {
  it('rejects requests without gateway credentials or a user', async () => {
    expect((await request(h.app).get(ROUTES.social.posts)).status).toBe(401);
    expect((await request(h.app).get(ROUTES.social.posts).set(await as(undefined))).status).toBe(401);
    const wrongAudience = await request(h.app)
      .get(ROUTES.social.posts)
      .set(INTERNAL_AUTH_HEADER, await h.internal(h.newUserId(), 'profile-service'));
    expect(wrongAudience.status).toBe(401);
  });
});

describe('posts', () => {
  it('creates text and photo posts, lists them newest first and serves the photo', async () => {
    const alice = await member('Alice');
    const text = await createPost(alice, { text: 'First run done' });
    expect(text.status, JSON.stringify(text.body)).toBe(201);
    expect(text.body).toMatchObject({ authorName: 'Alice', text: 'First run done', photoUrl: null, likeCount: 0, mine: true });

    const withPhoto = await createPost(alice, { text: 'Leg day', photo: { mimeType: 'image/jpeg', data: JPEG.toString('base64') } });
    expect(withPhoto.status).toBe(201);
    expect(withPhoto.body.photoUrl).toBe(`/v1/social/posts/${withPhoto.body.id}/photo`);

    const list = await request(h.app).get(ROUTES.social.posts).set(await as(alice));
    expect(list.body.posts.map((p: { text: string }) => p.text)).toEqual(['Leg day', 'First run done']);
    expect(list.body.nextCursor).toBeNull();

    const photo = await binary(request(h.app).get(withPhoto.body.photoUrl).set(await as(alice)));
    expect(photo.status).toBe(200);
    expect(photo.headers['content-type']).toBe('image/jpeg');
    expect(Buffer.compare(photo.body as Buffer, JPEG)).toBe(0);

    const summary = await request(h.app).get(ROUTES.social.me).set(await as(alice));
    expect(summary.body).toMatchObject({ displayName: 'Alice', posts: 2, followers: 0, following: 0 });
  });

  it('replays a retried create instead of duplicating it', async () => {
    const userId = await member('Retry');
    const k = key();
    const first = await createPost(userId, { text: 'Once' }, k);
    const again = await createPost(userId, { text: 'Once' }, k);
    expect(first.status).toBe(201);
    expect(again.status).toBe(200);
    expect(again.headers['idempotent-replayed']).toBe('true');
    expect(again.body.id).toBe(first.body.id);
    const reused = await createPost(userId, { text: 'Different' }, k);
    expect(reused.status).toBe(422);
    expect(await h.models.Post.countDocuments({ authorId: userId })).toBe(1);
  });

  it('validates content and requires an idempotency key', async () => {
    const userId = await member('Validator');
    expect((await createPost(userId, { text: '   ' })).status).toBe(400);
    expect((await createPost(userId, { text: 'x'.repeat(501) })).status).toBe(400);
    expect((await createPost(userId, { text: 'hi', authorId: h.newUserId() })).status).toBe(400);
    const fake = Buffer.from('<svg onload=alert(1)>').toString('base64');
    expect((await createPost(userId, { photo: { mimeType: 'image/jpeg', data: fake } })).status).toBe(400);
    const big = Buffer.concat([JPEG.subarray(0, 4), Buffer.alloc(POST_PHOTO_MAX_BYTES + 10)]);
    expect([400, 413]).toContain((await createPost(userId, { photo: { mimeType: 'image/jpeg', data: big.toString('base64') } })).status);
    const noKey = await request(h.app).post(ROUTES.social.posts).set(await as(userId)).send({ text: 'hi' });
    expect(noKey.status).toBe(400);
    expect(await h.models.Post.countDocuments({ authorId: userId })).toBe(0);
  });

  it('limits posts per day', async () => {
    const userId = await member('Busy');
    for (let i = 0; i < 5; i += 1) expect((await createPost(userId, { text: `post ${i}` })).status).toBe(201);
    const over = await createPost(userId, { text: 'one more' });
    expect(over.status).toBe(429);
  });

  it('pages with a cursor', async () => {
    const userId = await member('Pager');
    const docs = Array.from({ length: 25 }, (_, i) => ({
      authorId: userId,
      text: `p${i}`,
      hasPhoto: false,
      clientKey: `seed-key-${i}-abcdefgh`,
      requestHash: 'seed',
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
    }));
    await h.models.Post.insertMany(docs);
    const first = await request(h.app).get(ROUTES.social.posts).set(await as(userId));
    expect(first.body.posts).toHaveLength(20);
    expect(first.body.posts[0].text).toBe('p24');
    const second = await request(h.app).get(`${ROUTES.social.posts}?cursor=${first.body.nextCursor}`).set(await as(userId));
    expect(second.body.posts.map((p: { text: string }) => p.text)).toEqual(['p4', 'p3', 'p2', 'p1', 'p0']);
    expect(second.body.nextCursor).toBeNull();
    expect((await request(h.app).get(`${ROUTES.social.posts}?cursor=bad`).set(await as(userId))).status).toBe(400);
  });
});

describe('privacy', () => {
  it("hides a post from non-followers and lets only the author delete it", async () => {
    const alice = await member('Alice');
    const mallory = await member('Mallory');
    const post = await createPost(alice, { text: 'Private-ish', photo: { mimeType: 'image/jpeg', data: JPEG.toString('base64') } });
    const id = post.body.id as string;

    const feed = await request(h.app).get(ROUTES.social.posts).set(await as(mallory));
    expect(feed.body.posts).toHaveLength(0);
    expect((await request(h.app).get(post.body.photoUrl).set(await as(mallory))).status).toBe(404);
    expect((await request(h.app).put(postLikePath(id)).set(await as(mallory))).status).toBe(404);
    expect((await request(h.app).get(postCommentsPath(id)).set(await as(mallory))).status).toBe(404);
    expect((await request(h.app).post(postCommentsPath(id)).set(await as(mallory)).send({ text: 'hi' })).status).toBe(404);
    expect((await request(h.app).delete(postPath(id)).set(await as(mallory))).status).toBe(404);
    expect(await h.models.Post.countDocuments({ _id: id })).toBe(1);

    expect((await request(h.app).delete(postPath(id)).set(await as(alice))).status).toBe(204);
    expect(await h.models.PostPhoto.countDocuments({ postId: id })).toBe(0);
  });

  it('shows posts to followers, who can like and comment', async () => {
    const alice = await member('Alice');
    const bob = await member('Bob');
    const post = await createPost(alice, { text: 'Hello followers' });
    const id = post.body.id as string;

    const followed = await request(h.app).put(followPath(alice)).set(await as(bob));
    expect(followed.body.following).toBe(1);
    const feed = await request(h.app).get(ROUTES.social.posts).set(await as(bob));
    expect(feed.body.posts[0]).toMatchObject({ id, authorName: 'Alice', mine: false });

    const like = await request(h.app).put(postLikePath(id)).set(await as(bob));
    expect(like.body).toEqual({ likeCount: 1, likedByMe: true });
    const likeAgain = await request(h.app).put(postLikePath(id)).set(await as(bob));
    expect(likeAgain.body.likeCount).toBe(1);

    const comment = await request(h.app).post(postCommentsPath(id)).set(await as(bob)).send({ text: 'Nice work!' });
    expect(comment.status).toBe(201);
    expect(comment.body.commentCount).toBe(1);
    expect(comment.body.comments[0]).toMatchObject({ authorName: 'Bob', text: 'Nice work!', mine: true });

    const aliceView = await request(h.app).get(ROUTES.social.posts).set(await as(alice));
    expect(aliceView.body.posts[0]).toMatchObject({ likeCount: 1, commentCount: 1, likedByMe: false });
    const aliceSummary = await request(h.app).get(ROUTES.social.me).set(await as(alice));
    expect(aliceSummary.body.followers).toBe(1);

    const unlike = await request(h.app).delete(postLikePath(id)).set(await as(bob));
    expect(unlike.body).toEqual({ likeCount: 0, likedByMe: false });
    await request(h.app).delete(followPath(alice)).set(await as(bob));
    expect((await request(h.app).get(ROUTES.social.posts).set(await as(bob))).body.posts).toHaveLength(0);
  });

  it('rejects following yourself or unknown members', async () => {
    const userId = await member('Solo');
    expect((await request(h.app).put(followPath(userId)).set(await as(userId))).status).toBe(400);
    expect((await request(h.app).put(followPath(h.newUserId())).set(await as(userId))).status).toBe(404);
    expect((await request(h.app).put(followPath('not-an-id')).set(await as(userId))).status).toBe(400);
  });

  it('never logs post or comment text', async () => {
    const userId = await member('Quiet');
    const secret = `my-private-note-${key()}`;
    const post = await createPost(userId, { text: secret });
    await request(h.app).post(postCommentsPath(post.body.id)).set(await as(userId)).send({ text: secret });
    expect(h.logs.text()).not.toContain(secret);
  });
});
