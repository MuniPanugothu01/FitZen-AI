import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isCompletePhone, nationalDigits, toE164 } from '@/src/features/auth/utils/phone';

describe('phone auth input', () => {
  it('accepts a 10-digit Indian mobile number', () => {
    assert.equal(nationalDigits('98765 43210'), '9876543210');
    assert.equal(toE164('+91', '9876543210'), '+919876543210');
    assert.equal(isCompletePhone('+91', '9876543210'), true);
    assert.equal(isCompletePhone('+91', '5876543210'), false);
    assert.equal(isCompletePhone('+91', '987654321'), false);
  });
});
