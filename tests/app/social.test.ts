/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CreatePostSchema } from '@fitzen/contracts';
import { timeAgo } from '../../src/features/profile/utils/timeAgo';
import { profileDetailSections } from '../../src/features/profile/utils/profileFormat';
import { profileResponse } from './fixtures';

const NOW = new Date('2026-12-10T12:00:00Z');

describe('timeAgo', () => {
  it('describes recent times relatively and older ones by date', () => {
    assert.equal(timeAgo('2026-12-10T11:59:30Z', NOW), 'Just now');
    assert.equal(timeAgo('2026-12-10T11:55:00Z', NOW), '5m ago');
    assert.equal(timeAgo('2026-12-10T09:00:00Z', NOW), '3h ago');
    assert.equal(timeAgo('2026-12-08T12:00:00Z', NOW), '2d ago');
    assert.match(timeAgo('2026-11-01T12:00:00Z', NOW), /^1 Nov$/);
    assert.match(timeAgo('2025-11-01T12:00:00Z', NOW), /^1 Nov 2025$/);
  });
});

describe('post validation', () => {
  it('needs text or a photo, trims text and rejects unknown fields', () => {
    assert.equal(CreatePostSchema.safeParse({ text: '   ' }).success, false);
    assert.equal(CreatePostSchema.parse({ text: '  Leg day  ' }).text, 'Leg day');
    assert.equal(CreatePostSchema.safeParse({ text: 'hi', authorId: 'x' }).success, false);
    assert.equal(CreatePostSchema.safeParse({ photo: { mimeType: 'image/jpeg', data: '/9j/4AAQ' } }).success, true);
  });
});

describe('goals tab', () => {
  it('shows the server water target with the other daily targets', () => {
    const targets = profileDetailSections(profileResponse()).find((s) => s.title === 'Daily targets')!;
    assert.deepEqual(targets.rows.find((r) => r.label === 'Water'), { label: 'Water', value: '3.3 L (14 glasses)' });
    const older = profileDetailSections(profileResponse({}, { waterMl: undefined })).find((s) => s.title === 'Daily targets')!;
    assert.equal(older.rows.some((r) => r.label === 'Water'), false);
  });
});
