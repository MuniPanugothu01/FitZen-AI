/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { daysInMonth, mondayPad, monthCells } from '@/src/features/habits/utils/habitCalendar';

describe('habit calendar', () => {
  it('pads October 2026 so the 1st lands on Thursday', () => {
    assert.equal(mondayPad(2026, 9), 3);
    assert.equal(daysInMonth(2026, 9), 31);
    const cells = monthCells(2026, 9);
    assert.equal(cells[3], 1);
    assert.equal(cells[6], 4);
    assert.equal(cells.at(-1), null);
    assert.equal(cells.filter((d) => d != null).length, 31);
  });
});
