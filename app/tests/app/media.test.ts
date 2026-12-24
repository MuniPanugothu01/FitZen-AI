/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { retryUpload, uploadMedia, type MediaUploadDeps } from '@/src/features/media/utils/uploadMedia';
import type { PickedMedia } from '@/src/features/media/utils/pickMedia';

const file: PickedMedia = {
  uri: 'file:///tmp/meal.jpg',
  mimeType: 'image/jpeg',
  fileSize: 1200,
  width: 800,
  height: 600,
  kind: 'image',
};

const intent = {
  mediaId: 'aaaaaaaaaaaaaaaaaaaaaaaa',
  uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
  apiKey: '123456',
  timestamp: 1_700_000_000,
  signature: 'a'.repeat(40),
  publicId: 'fitzen-test/meals/images/id',
  resourceType: 'image' as const,
  type: 'authenticated' as const,
  eager: 'c_limit,w_1600',
  overwrite: 'false' as const,
  expiresAt: '2026-12-17T10:00:00.000Z',
};

const item = {
  mediaId: intent.mediaId,
  category: 'meal_image' as const,
  purpose: null,
  mimeType: 'image/jpeg' as const,
  fileSize: 1200,
  width: 800,
  height: 600,
  durationSec: null,
  uploadStatus: 'active' as const,
  createdAt: '2026-12-17T09:00:00.000Z',
  updatedAt: '2026-12-17T09:00:00.000Z',
  delivery: {
    url: 'https://res.cloudinary.com/demo/image/authenticated/s--sig--/meal.jpg',
    thumbnailUrl: null,
    expiresAt: '2026-12-17T09:05:00.000Z',
  },
};

describe('uploadMedia', () => {
  it('requests an intent, uploads directly, then confirms', async () => {
    const calls: string[] = [];
    const deps: MediaUploadDeps = {
      createIntent: async () => {
        calls.push('intent');
        return intent;
      },
      uploadToCloudinary: async (_intent, _file, onProgress) => {
        calls.push('cloud');
        onProgress?.({ loaded: 600, total: 1200 });
      },
      confirmUpload: async () => {
        calls.push('confirm');
        return item;
      },
    };
    let progress = 0;
    const result = await uploadMedia(file, { category: 'meal_image', onProgress: (p) => (progress = p.loaded / p.total) }, deps);
    assert.deepEqual(calls, ['intent', 'cloud', 'confirm']);
    assert.equal(progress, 0.5);
    assert.equal(result.mediaId, intent.mediaId);
  });

  it('retries after an upload failure', async () => {
    let attempts = 0;
    const deps: MediaUploadDeps = {
      createIntent: async () => intent,
      uploadToCloudinary: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error('network');
      },
      confirmUpload: async () => item,
    };
    await assert.rejects(() => uploadMedia(file, { category: 'progress_image' }, deps));
    const result = await retryUpload(file, { category: 'progress_image' }, deps);
    assert.equal(result.uploadStatus, 'active');
    assert.equal(attempts, 2);
  });

  it('rejects an unreadable file before talking to the backend', async () => {
    await assert.rejects(
      () =>
        uploadMedia(
          { ...file, fileSize: 0 },
          { category: 'meal_image' },
          {
            createIntent: async () => {
              throw new Error('should not run');
            },
            uploadToCloudinary: async () => undefined,
            confirmUpload: async () => item,
          },
        ),
      /could not be read/,
    );
  });
});

describe('picked media helpers', () => {
  it('keeps image and video selection results distinct', () => {
    const image: PickedMedia = { ...file, kind: 'image' };
    const video: PickedMedia = { ...file, mimeType: 'video/mp4', kind: 'video', durationSec: 12 };
    assert.equal(image.kind, 'image');
    assert.equal(video.kind, 'video');
    assert.equal(video.durationSec, 12);
  });
});
