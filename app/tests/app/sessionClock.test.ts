/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatSessionClock, repDigits } from '@/src/features/workout/utils/sessionClock';

describe('exercise session clock', () => {
  it('formats elapsed time as hh:mm:ss', () => {
    assert.equal(formatSessionClock(0), '00:00:00');
    assert.equal(formatSessionClock(84), '00:01:24');
  });

  it('splits the rep count into two flip digits', () => {
    assert.deepEqual(repDigits(0), ['0', '0']);
    assert.deepEqual(repDigits(11), ['1', '1']);
  });
});
