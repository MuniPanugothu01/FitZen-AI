import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomBytes } from 'node:crypto';
import { ROUTES } from '@fitzen/contracts';
import { INTERNAL_AUTH_HEADER } from '@fitzen/backend-shared';
import { validPayload } from '../../../../packages/contracts/test/fixtures';
import { fakeCloudinary } from '../../../test-support/fakeCloudinary';
import { createProfileHarness, type ProfileHarness } from './harness';

let h: ProfileHarness;
beforeAll(async () => {
  h = await createProfileHarness();
});
afterAll(async () => {
  await h?.close();
});

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(200), Buffer.from([0xff, 0xd9])]);

async function as(userId: string) {
  return { [INTERNAL_AUTH_HEADER]: await h.internal(userId) };
}

function mockGoogle(picture: string) {
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.startsWith('https://oauth2.googleapis.com/tokeninfo')) {
      return new Response(
        JSON.stringify({
          aud: 'test-web-client.apps.googleusercontent.com',
          iss: 'https://accounts.google.com',
          email_verified: 'true',
          picture,
          exp: String(Math.floor(Date.now() / 1000) + 3600),
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    if (url.startsWith('https://lh3.googleusercontent.com/')) {
      return new Response(JPEG, { status: 200, headers: { 'content-type': 'image/jpeg' } });
    }
    return original(input);
  }) as typeof fetch;
  return () => {
    globalThis.fetch = original;
  };
}

describe('google profile photo', () => {
  it('stores the Google photo and shows it after onboarding', async () => {
    const userId = h.newUserId();
    const restore = mockGoogle('https://lh3.googleusercontent.com/a/photo=s96-c');
    try {
      const imported = await request(h.app)
        .put(ROUTES.profile.googleAvatar)
        .set(await as(userId))
        .send({ idToken: 'google-id-token-value' });
      expect(imported.status).toBe(204);

      const created = await request(h.app)
        .put(ROUTES.onboarding.submit)
        .set(await as(userId))
        .set('idempotency-key', randomBytes(16).toString('hex'))
        .send(validPayload());
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      expect(created.body.profile.avatarUrl).toBe('/v1/profile/avatar?v=1');

      const photo = await request(h.app).get(ROUTES.profile.avatar).set(await as(userId));
      expect(photo.status).toBe(200);
      expect(photo.headers['content-type']).toBe('image/jpeg');
    } finally {
      restore();
    }
  });

  it('does not replace a photo the user already has', async () => {
    const userId = h.newUserId();
    await request(h.app)
      .put(ROUTES.onboarding.submit)
      .set(await as(userId))
      .set('idempotency-key', randomBytes(16).toString('hex'))
      .send(validPayload());
    await request(h.app)
      .put(ROUTES.profile.avatar)
      .set(await as(userId))
      .send({ mimeType: 'image/jpeg', data: JPEG.toString('base64') });

    const restore = mockGoogle('https://lh3.googleusercontent.com/a/other=s96-c');
    try {
      const imported = await request(h.app)
        .put(ROUTES.profile.googleAvatar)
        .set(await as(userId))
        .send({ idToken: 'google-id-token-value' });
      expect(imported.status).toBe(204);
      const me = await request(h.app).get(ROUTES.profile.me).set(await as(userId));
      expect(me.body.profile.avatarUrl).toBe('/v1/profile/avatar?v=1');
    } finally {
      restore();
    }
  });
});

describe('google profile photo when Cloudinary rejects the upload', () => {
  it('keeps the Google photo and serves it after onboarding', async () => {
    const cloud = fakeCloudinary();
    cloud.failures.upload = 403;
    const mediaHarness = await createProfileHarness({ media: cloud });
    const userId = mediaHarness.newUserId();
    const auth = async () => ({ [INTERNAL_AUTH_HEADER]: await mediaHarness.internal(userId) });
    const restore = mockGoogle('https://lh3.googleusercontent.com/a/photo=s96-c');
    try {
      const imported = await request(mediaHarness.app)
        .put(ROUTES.profile.googleAvatar)
        .set(await auth())
        .send({ idToken: 'google-id-token-value' });
      expect(imported.status).toBe(204);

      const created = await request(mediaHarness.app)
        .put(ROUTES.onboarding.submit)
        .set(await auth())
        .set('idempotency-key', randomBytes(16).toString('hex'))
        .send(validPayload());
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      expect(created.body.profile.avatarUrl).toBe('/v1/profile/avatar?v=1');

      const photo = await request(mediaHarness.app).get(ROUTES.profile.avatar).set(await auth());
      expect(photo.status).toBe(200);
      expect(photo.headers['content-type']).toBe('image/jpeg');
    } finally {
      restore();
      await mediaHarness.close();
    }
  });
});
