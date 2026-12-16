/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readCacheEntry, toCacheEntry } from '@/src/features/profile/data/profileCacheEntry';
import { profileResponse } from './fixtures';

describe('profile device cache', () => {
  it('never stores health conditions or injuries', () => {
    const entry = toCacheEntry('user-a', profileResponse());
    const raw = JSON.stringify(entry);
    assert.ok(!raw.includes('diabetes'));
    assert.ok(!raw.includes('knee'));
    assert.deepEqual(entry.response.profile.healthConditions, []);
  });

  it("returns the entry only for the user it belongs to", () => {
    const raw = JSON.stringify(toCacheEntry('user-a', profileResponse()));
    assert.ok(readCacheEntry(raw, 'user-a'));
    assert.equal(readCacheEntry(raw, 'user-b'), null);
  });

  it('rejects an entry whose profile belongs to someone else', () => {
    const tampered = JSON.stringify(toCacheEntry('user-b', profileResponse()));
    assert.equal(readCacheEntry(tampered, 'user-b'), null);
  });

  it('ignores missing or malformed data', () => {
    assert.equal(readCacheEntry(null, 'user-a'), null);
    assert.equal(readCacheEntry('{not json', 'user-a'), null);
    assert.equal(readCacheEntry(JSON.stringify({ v: 1, userId: 'user-a' }), 'user-a'), null);
  });
});
