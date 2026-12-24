/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildHomeView, homeBannerState } from '@/src/features/home/utils/homeViewModel';
import { ApiError } from '@/src/lib/api/errors';
import { profileResponse } from './fixtures';

describe('buildHomeView', () => {
  it('uses only server values for targets', () => {
    const view = buildHomeView(profileResponse());
    assert.equal(view.calorieTarget, 2131);
    assert.equal(view.bmrKcal, 1749);
    assert.equal(view.tdeeKcal, 2711);
    assert.deepEqual(
      view.macros.map((m) => [m.id, m.goalG]),
      [['carbs', 249], ['protein', 144], ['fat', 59]],
    );
    assert.deepEqual(view.notes, []);
  });

  it('never falls back to a default calorie goal', () => {
    const view = buildHomeView(profileResponse({}, { calories: 1650 }));
    assert.equal(view.calorieTarget, 1650);
    assert.notEqual(view.calorieTarget, 2200);
  });

  it('explains safety limits applied to targets', () => {
    const view = buildHomeView(
      profileResponse({ isMinor: true }, { restrictions: ['minor_deficit_limited', 'calorie_floor_applied'], floorApplied: true }),
    );
    assert.equal(view.notes.length, 2);
    assert.match(view.notes[0], /Under 18/);
  });

  it('keeps each account separate: a different response gives a different view', () => {
    const a = buildHomeView(profileResponse());
    const b = buildHomeView(profileResponse({ userId: 'user-b', displayName: 'Asha' }, { calories: 1800 }));
    assert.notEqual(a.calorieTarget, b.calorieTarget);
  });
});

describe('homeBannerState', () => {
  const base = { error: null, fromCache: false, refreshing: false };

  it('shows loading, missing and hard errors', () => {
    assert.equal(homeBannerState({ ...base, status: 'loading' }).kind, 'loading');
    assert.equal(homeBannerState({ ...base, status: 'signedOut' }).kind, 'none');
    assert.equal(homeBannerState({ ...base, status: 'missing' }).kind, 'missing');
    const err = homeBannerState({ ...base, status: 'error', error: new ApiError('server', 'x', 503) });
    assert.equal(err.kind, 'error');
  });

  it('flags offline data when a refresh fails over existing data', () => {
    const state = homeBannerState({ ...base, status: 'ready', error: new ApiError('network', 'offline') });
    assert.equal(state.kind, 'stale');
    assert.match((state as { message: string }).message, /offline/);
  });

  it('shows nothing when data is fresh', () => {
    assert.equal(homeBannerState({ ...base, status: 'ready' }).kind, 'none');
    assert.equal(homeBannerState({ ...base, status: 'ready', fromCache: true, refreshing: true }).kind, 'none');
    assert.equal(homeBannerState({ ...base, status: 'ready', fromCache: true }).kind, 'stale');
  });
});
