import { describe, expect, it } from 'vitest';
import { MediaEnvSchema, MEDIA_KINDS, createCloudinaryClient, deliverySignature, detectMediaType, parseEnv } from '../src';
import { fakeCloudinary } from '../../test-support/fakeCloudinary';

const bytes = (...parts: (number[] | string)[]) =>
  Buffer.concat([...parts.map((p) => (typeof p === 'string' ? Buffer.from(p, 'latin1') : Buffer.from(p))), Buffer.alloc(16)]);

describe('detectMediaType', () => {
  it('identifies files by their content', () => {
    expect(detectMediaType(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(detectMediaType(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(detectMediaType(bytes('RIFF\x00\x00\x00\x00WEBP'))).toBe('image/webp');
    expect(detectMediaType(bytes('\x00\x00\x00\x18ftypisom'))).toBe('video/mp4');
    expect(detectMediaType(bytes('\x00\x00\x00\x14ftypqt  '))).toBe('video/quicktime');
  });

  it('rejects scripts, markup, executables and truncated files', () => {
    for (const sample of ['<svg onload=alert(1)>', '<html><script>', 'MZ\x90\x00\x03', '#!/bin/sh\nrm -rf', 'PK\x03\x04archive', 'GIF89a......']) {
      expect(detectMediaType(bytes(sample)), sample).toBeNull();
    }
    expect(detectMediaType(Buffer.from([0xff, 0xd8]))).toBeNull();
  });
});

describe('Cloudinary client', () => {
  const cloud = fakeCloudinary();
  const client = createCloudinaryClient({ ...cloud.config, fetchImpl: cloud.fetchImpl });

  it('signs delivery URLs over the transformation and public id', () => {
    const url = client.deliveryUrl('fitzen/users/profiles/abc', { resourceType: 'image', format: 'jpg', transformation: 'c_limit,w_512,h_512,q_auto,f_jpg' });
    const sig = deliverySignature('c_limit,w_512,h_512,q_auto,f_jpg/fitzen/users/profiles/abc.jpg', cloud.config.apiSecret);
    expect(url).toBe(`https://res.cloudinary.com/${cloud.config.cloudName}/image/authenticated/${sig}/c_limit,w_512,h_512,q_auto,f_jpg/fitzen/users/profiles/abc.jpg`);
    expect(sig).toMatch(/^s--[A-Za-z0-9_-]{8}--$/);
    expect(url).not.toContain(cloud.config.apiSecret);
  });

  it('refuses unsafe public ids and transformations', () => {
    for (const id of ['../etc/passwd', 'a?b', 'a b', '/leading', 'UPPER']) {
      expect(() => client.deliveryUrl(id, { resourceType: 'image', format: 'jpg' }), id).toThrow();
    }
    expect(() => client.deliveryUrl('ok/id', { resourceType: 'image', format: 'jpg', transformation: 'w_1;rm' })).toThrow();
  });

  it('uploads as authenticated with eager versions, fetches a derived version and deletes', async () => {
    const jpeg = bytes([0xff, 0xd8, 0xff, 0xe0]);
    const eager = [MEDIA_KINDS.temporary.variants.full.transformation];
    const uploaded = await client.upload({ bytes: jpeg, mimeType: 'image/jpeg', publicId: 'fitzen-test/temporary/unit', resourceType: 'image', eager });
    expect(uploaded).toMatchObject({ publicId: 'fitzen-test/temporary/unit', format: 'jpg', bytes: jpeg.length });
    expect(uploaded.eagerUrls[0]).toBe(client.deliveryUrl(uploaded.publicId, { resourceType: 'image', format: 'jpg', transformation: eager[0] }));

    const fetched = await client.fetchDerived(uploaded.publicId, { resourceType: 'image', format: 'jpg', transformation: eager[0]!, maxBytes: 1_000_000 });
    expect(Buffer.compare(fetched.data, jpeg)).toBe(0);
    await expect(
      client.fetchDerived(uploaded.publicId, { resourceType: 'image', format: 'jpg', transformation: eager[0]!, maxBytes: 10 }),
    ).rejects.toMatchObject({ kind: 'rejected' });

    expect(await client.destroy(uploaded.publicId, 'image')).toBe('deleted');
    expect(await client.destroy(uploaded.publicId, 'image')).toBe('not_found');
  });

  it('classifies provider failures without exposing response bodies', async () => {
    const wrong = createCloudinaryClient({ ...cloud.config, apiSecret: 'wrong-secret-value', fetchImpl: cloud.fetchImpl });
    await expect(wrong.ping()).rejects.toMatchObject({ name: 'MediaProviderError', kind: 'auth' });
    cloud.failures.destroy = 500;
    const err = await client.destroy('fitzen-test/temporary/x', 'image').catch((e: Error) => e);
    expect(err).toMatchObject({ kind: 'unavailable' });
    expect((err as Error).message).not.toContain('provider error detail');
    cloud.failures.destroy = 'timeout';
    await expect(client.destroy('fitzen-test/temporary/x', 'image')).rejects.toMatchObject({ kind: 'timeout' });
    cloud.failures.destroy = null;
  });
});

describe('MediaEnvSchema', () => {
  it('requires Cloudinary storage in production and validates names', () => {
    expect(() => parseEnv(MediaEnvSchema, { NODE_ENV: 'production', MEDIA_STORAGE: 'mongo' })).toThrow(/MEDIA_STORAGE/);
    expect(() => parseEnv(MediaEnvSchema, { CLOUDINARY_ROOT_FOLDER: '../escape' })).toThrow(/CLOUDINARY_ROOT_FOLDER/);
    const err = (() => {
      try {
        parseEnv(MediaEnvSchema, { CLOUDINARY_API_SECRET: 'short', CLOUDINARY_API_KEY: 'not-digits' });
      } catch (e) {
        return (e as Error).message;
      }
      return '';
    })();
    expect(err).toMatch(/CLOUDINARY_API_KEY/);
    expect(err).not.toContain('not-digits');
    expect(err).not.toContain('short');
  });
});
